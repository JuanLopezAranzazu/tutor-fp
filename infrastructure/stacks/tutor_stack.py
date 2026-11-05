import os

from aws_cdk import (
    CfnOutput,
    Duration,
    Fn,
    RemovalPolicy,
    Stack,
    aws_apigatewayv2 as apigwv2,
    aws_cloudfront as cloudfront,
    aws_cloudfront_origins as origins,
    aws_ecr_assets as ecr_assets,
    aws_iam as iam,
    aws_lambda as _lambda,
    aws_s3 as s3,
    aws_s3_deployment as s3deploy,
)
from aws_cdk.aws_apigatewayv2_integrations import HttpLambdaIntegration
from constructs import Construct

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

LLM_MODEL_ID = "amazon.nova-lite-v1:0"
EMBED_MODEL_ID = "amazon.titan-embed-text-v2:0"


class TutorStack(Stack):
    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        # Secretos de despliegue: `cdk deploy -c database_url=... -c jwt_secret=...`
        # o variables de entorno DATABASE_URL / JWT_SECRET.
        database_url = self.node.try_get_context("database_url") or os.environ.get("DATABASE_URL")
        jwt_secret = self.node.try_get_context("jwt_secret") or os.environ.get("JWT_SECRET")
        if not database_url or not jwt_secret:
            raise ValueError("Define DATABASE_URL y JWT_SECRET (variables de entorno o -c).")

        # 1) Frontend estático -------------------------------------------------
        site_bucket = s3.Bucket(
            self,
            "SiteBucket",
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            encryption=s3.BucketEncryption.S3_MANAGED,
            enforce_ssl=True,
            removal_policy=RemovalPolicy.DESTROY,
            auto_delete_objects=True,
        )

        # 2) Documentos originales (PDF/MD/TXT) --------------------------------
        docs_bucket = s3.Bucket(
            self,
            "DocsBucket",
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            encryption=s3.BucketEncryption.S3_MANAGED,
            enforce_ssl=True,
            removal_policy=RemovalPolicy.RETAIN,
        )

        # 3) Lambda (imagen de contenedor): FastAPI + Mangum --------------------
        api_fn = _lambda.DockerImageFunction(
            self,
            "ApiFunction",
            code=_lambda.DockerImageCode.from_image_asset(
                os.path.join(ROOT, "backend"),
                platform=ecr_assets.Platform.LINUX_AMD64,
            ),
            architecture=_lambda.Architecture.X86_64,
            memory_size=1024,
            timeout=Duration.seconds(30),  # el integration timeout de HTTP API es máx. 30 s
            environment={
                "DATABASE_URL": database_url,
                "JWT_SECRET": jwt_secret,
                "DOCS_BUCKET": docs_bucket.bucket_name,
                "BEDROCK_REGION": self.region,
                "LLM_MODEL_ID": LLM_MODEL_ID,
                "EMBED_MODEL_ID": EMBED_MODEL_ID,
                # Opcional: código de curso exigido al registrarse (-c registration_code=...).
                "REGISTRATION_CODE": self.node.try_get_context("registration_code")
                or os.environ.get("REGISTRATION_CODE", ""),
            },
        )
        docs_bucket.grant_read_write(api_fn)
        api_fn.add_to_role_policy(
            iam.PolicyStatement(
                actions=[
                    "bedrock:InvokeModel",
                    "bedrock:InvokeModelWithResponseStream",
                    "bedrock:Converse",
                ],
                resources=[
                    f"arn:aws:bedrock:{self.region}::foundation-model/{LLM_MODEL_ID}",
                    f"arn:aws:bedrock:{self.region}::foundation-model/{EMBED_MODEL_ID}",
                ],
            )
        )

        # 4) HTTP API (v2): /{proxy+} -> Lambda ---------------------------------
        http_api = apigwv2.HttpApi(self, "HttpApi", api_name="tutor-fp-api")
        http_api.add_routes(
            path="/{proxy+}",
            methods=[apigwv2.HttpMethod.ANY],
            integration=HttpLambdaIntegration("LambdaIntegration", api_fn),
        )

        # CloudFront: S3 (SPA) por defecto y /api/* hacia API Gateway.
        # Así front y API comparten dominio HTTPS y no se necesita CORS.
        spa_rewrite = cloudfront.Function(
            self,
            "SpaRewrite",
            runtime=cloudfront.FunctionRuntime.JS_2_0,
            code=cloudfront.FunctionCode.from_inline(
                "function handler(event){var r=event.request;"
                "if(r.uri.indexOf('.')===-1){r.uri='/index.html';}return r;}"
            ),
        )
        api_domain = Fn.select(2, Fn.split("/", http_api.api_endpoint))

        distribution = cloudfront.Distribution(
            self,
            "Distribution",
            default_root_object="index.html",
            minimum_protocol_version=cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
            default_behavior=cloudfront.BehaviorOptions(
                origin=origins.S3BucketOrigin.with_origin_access_control(site_bucket),
                viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                function_associations=[
                    cloudfront.FunctionAssociation(
                        function=spa_rewrite,
                        event_type=cloudfront.FunctionEventType.VIEWER_REQUEST,
                    )
                ],
            ),
            additional_behaviors={
                "/api/*": cloudfront.BehaviorOptions(
                    origin=origins.HttpOrigin(api_domain, protocol_policy=cloudfront.OriginProtocolPolicy.HTTPS_ONLY),
                    viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
                    allowed_methods=cloudfront.AllowedMethods.ALLOW_ALL,
                    cache_policy=cloudfront.CachePolicy.CACHING_DISABLED,
                    origin_request_policy=cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
                )
            },
        )

        # Publica el build de Vite en S3 y lo invalida en CloudFront.
        s3deploy.BucketDeployment(
            self,
            "DeploySite",
            sources=[s3deploy.Source.asset(os.path.join(ROOT, "frontend", "dist"))],
            destination_bucket=site_bucket,
            distribution=distribution,
            distribution_paths=["/*"],
        )

        CfnOutput(self, "SiteUrl", value=f"https://{distribution.distribution_domain_name}")
        CfnOutput(self, "DocsBucketName", value=docs_bucket.bucket_name)
