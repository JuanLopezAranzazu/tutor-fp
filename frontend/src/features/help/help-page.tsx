import {
  BarChart3Icon,
  ClipboardCheckIcon,
  MessageSquareIcon,
  UserIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth";

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.userAgent);
const MOD = isMac ? "⌘" : "Ctrl";

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">
      {children}
    </kbd>
  );
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div>
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

const List = ({ children }: { children: ReactNode }) => (
  <ul className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
    {children}
  </ul>
);

function Guide({
  items,
}: {
  items: { id: string; title: string; icon?: ReactNode; body: ReactNode }[];
}) {
  return (
    <Accordion type="single" collapsible className="rounded-lg border px-4">
      {items.map((it) => (
        <AccordionItem key={it.id} value={it.id}>
          <AccordionTrigger className="text-base font-medium hover:no-underline">
            <span className="flex items-center gap-2.5">
              {it.icon && (
                <span
                  aria-hidden
                  className="text-muted-foreground [&_svg]:size-4"
                >
                  {it.icon}
                </span>
              )}
              {it.title}
            </span>
          </AccordionTrigger>
          <AccordionContent className="space-y-3 text-[0.9375rem] leading-7 text-muted-foreground">
            {it.body}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

export default function HelpPage() {
  const { role } = useAuth();

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-10 px-4 py-8">
        <header>
          <h2 className="text-2xl font-semibold tracking-tight">
            Cómo sacarle provecho al tutor
          </h2>
          <p className="mt-2 max-w-prose text-muted-foreground">
            Tutor FP no resuelve tus ejercicios: te ayuda a resolverlos tú. Aquí
            tienes cómo funciona y cómo usar cada parte de la aplicación.
          </p>
        </header>

        <Section
          id="metodo"
          title="El método: aprender preguntando"
          description="El tutor te guía paso a paso con el material de tu curso."
        >
          <Card>
            <CardContent className="space-y-4">
              <List>
                <li>
                  Responde con un <strong>pequeño paso</strong> o una pista, no
                  con la solución completa, aunque se la pidas.
                </li>
                <li>
                  Usa el <strong>material que cargó tu docente</strong> y te
                  dice en qué documentos se basó (“Basado en…”).
                </li>
                <li>
                  Siempre termina con <strong>una pregunta</strong> para que tú
                  sigas razonando. Se muestra resaltada:
                </li>
              </List>
              <p
                role="note"
                className="border-l-4 border-highlight-bar bg-highlight px-4 py-3 font-medium text-highlight-foreground"
              >
                ¿Cuánto debería valer la suma de una lista vacía?
              </p>
              <p className="text-sm text-muted-foreground">
                Contesta esa pregunta en tu siguiente mensaje: así la
                conversación avanza y entiendes el porqué de cada paso.
              </p>
            </CardContent>
          </Card>
        </Section>

        <Section id="preguntar" title="Cómo preguntar bien">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              [
                "Cuenta dónde estás",
                "Di qué intentaste y dónde te trabaste. “No sé por dónde empezar” también es válido.",
              ],
              [
                "Pega tu código",
                "Pégalo tal cual, con su indentación. El tutor lo lee y señala qué revisar sin reescribirlo.",
              ],
              [
                "Una duda por mensaje",
                "Es más fácil guiarte paso a paso si cada mensaje trata una sola cosa.",
              ],
              [
                "Usa el filtro de tema",
                "Bajo el cuadro de texto puedes limitar la búsqueda de material a un tema concreto.",
              ],
            ].map(([title, text]) => (
              <Card key={title} className="gap-1 py-4">
                <CardHeader className="pb-0">
                  <CardTitle className="text-base">{title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{text}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>

        <Section id="funciones" title="Guía de funciones">
          <Guide
            items={[
              {
                id: "conversaciones",
                title: "Conversaciones",
                icon: <MessageSquareIcon />,
                body: (
                  <>
                    <p>
                      Cada conversación se guarda en el panel lateral, agrupada
                      por fecha.
                    </p>
                    <List>
                      <li>
                        <strong>Fijar:</strong> las fijadas aparecen arriba, en
                        el grupo “Fijadas”.
                      </li>
                      <li>
                        <strong>Renombrar o eliminar:</strong> con el botón ⋯ de
                        la conversación, en el panel lateral o junto al título.
                      </li>
                      <li>
                        <strong>Buscar:</strong> pulsa <Kbd>{MOD}</Kbd>{" "}
                        <Kbd>K</Kbd> y escribe al menos 2 letras. Busca en los
                        títulos y también dentro de los mensajes.
                      </li>
                      <li>
                        <strong>Copiar:</strong> cada respuesta y cada bloque de
                        código tienen su botón de copiar.
                      </li>
                    </List>
                  </>
                ),
              },
              {
                id: "quiz",
                title: "Quizzes",
                icon: <ClipboardCheckIcon />,
                body: (
                  <>
                    <p>
                      Pon a prueba lo que sabes con preguntas generadas a partir
                      del material del curso.
                    </p>
                    <List>
                      <li>
                        Elige un tema (o todos), cuántas preguntas y la
                        dificultad. Generarlo tarda unos segundos.
                      </li>
                      <li>
                        Respondes una pregunta a la vez y, al comprobarla, ves
                        si acertaste y por qué.
                      </li>
                      <li>
                        Al final tienes tu puntaje y una revisión. En las que
                        fallaste, <strong>Preguntar al tutor</strong> abre el
                        chat con tu duda ya escrita.
                      </li>
                      <li>
                        Puedes dejar un quiz a medias y retomarlo desde “Mis
                        quizzes”.
                      </li>
                      <li>Hay un límite de 10 quizzes generados por hora.</li>
                    </List>
                  </>
                ),
              },
              {
                id: "estadisticas",
                title: "Estadísticas",
                icon: <BarChart3Icon />,
                body: (
                  <>
                    <p>
                      Tu progreso en un vistazo: actividad de los últimos 30
                      días, racha de días seguidos, promedio y evolución en
                      quizzes.
                    </p>
                    <p>
                      En “Rendimiento por tema” verás cuál te cuesta más,
                      marcado como “Para repasar”, con un acceso directo para
                      practicarlo.
                    </p>
                  </>
                ),
              },
              {
                id: "perfil",
                title: "Perfil y cuenta",
                icon: <UserIcon />,
                body: (
                  <List>
                    <li>
                      Desde tu menú de usuario (abajo en el panel lateral)
                      entras a <strong>Mi perfil</strong>.
                    </li>
                    <li>
                      Puedes cambiar tu nombre, tu correo y tu contraseña. Para
                      el correo y la contraseña se te pedirá la contraseña
                      actual.
                    </li>
                    <li>
                      Puedes eliminar tu cuenta: se borran también tus
                      conversaciones y quizzes, y no se puede deshacer.
                    </li>
                  </List>
                ),
              },
            ]}
          />
        </Section>

        <Section id="faq" title="Preguntas frecuentes">
          <Guide
            items={[
              {
                id: "q1",
                title: "¿Por qué el tutor no me da la respuesta?",
                body: (
                  <p>
                    Es a propósito: el objetivo es que aprendas a llegar a ella.
                    Si estás atascado, cuéntale exactamente dónde y te dará una
                    pista más concreta.
                  </p>
                ),
              },
              {
                id: "q2",
                title: "¿El tutor puede equivocarse?",
                body: (
                  <p>
                    Sí. Es una herramienta de IA. Contrasta lo importante con
                    tus apuntes o con tu docente, y revisa los documentos que
                    aparecen en “Basado en”.
                  </p>
                ),
              },
              {
                id: "q3",
                title: "¿Qué significa “Basado en”?",
                body: (
                  <p>
                    Son los documentos del curso que el tutor consultó para esa
                    respuesta. Si no aparece ninguno, no encontró material
                    relacionado y respondió con principios generales.
                  </p>
                ),
              },
              {
                id: "q4",
                title: "¿Por qué tarda en responder?",
                body: (
                  <p>
                    Primero busca en el material del curso y luego redacta la
                    respuesta, y esta aparece completa al terminar. Generar un
                    quiz puede tardar un poco más. Si falla, inténtalo de nuevo.
                  </p>
                ),
              },
              {
                id: "q5",
                title: "Olvidé mi contraseña",
                body: (
                  <p>
                    Por ahora no hay recuperación automática. Pide a tu docente
                    que la restablezca desde el panel de administración y
                    cámbiala luego en Mi perfil.
                  </p>
                ),
              },
              {
                id: "q6",
                title: "No puedo registrarme",
                body: (
                  <p>
                    Si te piden un código del curso, solicítaselo a tu docente.
                    Si dice que el correo ya existe, inicia sesión en lugar de
                    registrarte.
                  </p>
                ),
              },
              {
                id: "q7",
                title: "¿Mi docente ve mis conversaciones?",
                body: (
                  <p>
                    El panel del docente muestra solo datos agregados (por
                    ejemplo, cuántas preguntas se hicieron y qué temas se
                    consultan más). No incluye el contenido de tus
                    conversaciones.
                  </p>
                ),
              },
            ]}
          />
        </Section>

        <Section id="atajos" title="Atajos de teclado">
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Atajo</TableHead>
                  <TableHead>Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  [
                    <>
                      <Kbd>{MOD}</Kbd> <Kbd>K</Kbd>
                    </>,
                    "Buscar conversaciones y ejecutar acciones",
                  ],
                  [<Kbd key="e">Intro</Kbd>, "Enviar el mensaje al tutor"],
                  [
                    <>
                      <Kbd>Mayús</Kbd> <Kbd>Intro</Kbd>
                    </>,
                    "Salto de línea en el mensaje",
                  ],
                  [
                    <>
                      <Kbd>{MOD}</Kbd> <Kbd>B</Kbd>
                    </>,
                    "Mostrar u ocultar el panel lateral",
                  ],
                  [<Kbd key="esc">Esc</Kbd>, "Cerrar ventanas y menús"],
                ].map(([keys, action], i) => (
                  <TableRow key={i}>
                    <TableCell className="whitespace-nowrap">{keys}</TableCell>
                    <TableCell>{action}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Section>

        {role === "admin" && (
          <Section
            id="docentes"
            title="Para docentes"
            description="Cómo preparar el curso para que el tutor funcione bien."
          >
            <Badge variant="default" className="-mt-2">
              Solo visible para docentes
            </Badge>
            <Guide
              items={[
                {
                  id: "material",
                  title: "Cargar material",
                  body: (
                    <>
                      <p>
                        En{" "}
                        <Link
                          to="/admin"
                          className="font-medium text-primary underline underline-offset-4"
                        >
                          Administración
                        </Link>{" "}
                        primero crea los <strong>temas</strong> y luego sube los{" "}
                        <strong>documentos</strong> de cada uno.
                      </p>
                      <List>
                        <li>
                          Formatos: PDF, MD o TXT, de hasta 4 MB. Los PDF deben
                          tener texto seleccionable; las imágenes escaneadas no
                          se pueden leer.
                        </li>
                        <li>
                          Usa <strong>títulos descriptivos</strong>: aparecen
                          como fuente en las respuestas que ve el estudiante.
                        </li>
                        <li>
                          Un documento bien estructurado, con secciones y
                          ejemplos, produce mejores respuestas.
                        </li>
                        <li>
                          Puedes cambiar el título o el tema de un documento
                          después; sus fragmentos se mueven con él. Para cambiar
                          su contenido, sube uno nuevo y elimina el anterior.
                        </li>
                        <li>
                          Un tema solo se puede eliminar cuando no tiene
                          documentos.
                        </li>
                      </List>
                    </>
                  ),
                },
                {
                  id: "usuarios",
                  title: "Gestionar usuarios",
                  body: (
                    <List>
                      <li>
                        Crea cuentas de estudiante o de docente, o comparte el{" "}
                        <strong>código del curso</strong> para que se registren
                        solos.
                      </li>
                      <li>
                        <strong>Desactivar</strong> quita el acceso conservando
                        los datos; <strong>eliminar</strong> borra la cuenta y
                        sus conversaciones.
                      </li>
                      <li>
                        Restablecer una contraseña te permite ayudar a quien la
                        olvidó; compártela por un canal seguro.
                      </li>
                      <li>
                        No puedes cambiar tu propio rol, desactivarte ni
                        eliminarte desde esta pantalla.
                      </li>
                    </List>
                  ),
                },
                {
                  id: "seguimiento",
                  title: "Seguimiento del curso",
                  body: (
                    <p>
                      En{" "}
                      <Link
                        to="/stats"
                        className="font-medium text-primary underline underline-offset-4"
                      >
                        Estadísticas
                      </Link>
                      , la pestaña “Curso” muestra el uso del tutor, el
                      desempeño por tema y los documentos más consultados. Los
                      temas con menor promedio aparecen primero: son buenos
                      candidatos para reforzar con más material.
                    </p>
                  ),
                },
              ]}
            />
          </Section>
        )}
      </div>
    </div>
  );
}
