#!/usr/bin/env python3
import os

import aws_cdk as cdk

from stacks.tutor_stack import TutorStack

app = cdk.App()
TutorStack(
    app,
    "TutorStack",
    env=cdk.Environment(
        account=os.getenv("CDK_DEFAULT_ACCOUNT"),
        region=os.getenv("CDK_DEFAULT_REGION", "us-east-1"),
    ),
)
app.synth()
