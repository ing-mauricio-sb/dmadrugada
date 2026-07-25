import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SiteFooter } from "@/components/brand/SiteFooter";
import { CONTAINER, CONTAINER_PAD } from "@/lib/layout";
import { SITE } from "@/lib/site";
import {
  LEGAL,
  ARCO_DEADLINES,
  VOLUNTARY_PURPOSES,
  PRIVACY_PATH,
} from "@/lib/legal";

export const metadata: Metadata = {
  title: "Aviso de privacidad",
  description: `Cómo ${SITE.name} recaba, usa y protege tus datos personales, conforme a la Ley N° 29733 de Protección de Datos Personales del Perú.`,
  alternates: { canonical: PRIVACY_PATH },
};

/**
 * Privacy notice.
 *
 * A Server Component of static prose — no client boundary, no JavaScript. The
 * content is deliberately narrower than CONTAINER: the catalogue reads as a
 * grid, this reads as a document, and a 1280px line of legal text is unreadable.
 *
 * The text describes what the code actually does. Two places where that matters
 * and where a copied notice would lie: there is no analytics or tracking pixel
 * anywhere in this app (only the cart lives in localStorage), and there is no
 * database yet — the order travels over WhatsApp. Both are stated as such.
 */
export default function PrivacyPage() {
  return (
    <>
      <header className="border-b-2 border-hair">
        <div
          className={`${CONTAINER} ${CONTAINER_PAD} flex items-center justify-between gap-3 py-3`}
        >
          <Link href="/" aria-label={`Ir a la carta de ${SITE.name}`}>
            <Logo />
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-blue-ink underline decoration-hair underline-offset-4 hover:decoration-blue"
          >
            Volver a la carta
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 py-8 lg:px-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Aviso de privacidad
        </h1>
        <p className="mt-3 text-base text-muted">
          Este documento explica qué datos personales recaba{" "}
          {SITE.name}, para qué los usa, con quién los comparte y cómo puedes
          controlarlos. Está redactado conforme a la{" "}
          <strong className="font-bold text-ink">
            Ley N° 29733, Ley de Protección de Datos Personales
          </strong>
          , y su reglamento aprobado por Decreto Supremo N° 016-2024-JUS.
        </p>

        <nav
          aria-label="Contenido del aviso"
          className="mt-6 rounded-2xl border-2 border-hair bg-sky px-5 py-4"
        >
          <h2 className="font-display text-sm font-extrabold tracking-wide text-blue-ink uppercase">
            Contenido
          </h2>
          <ol className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {SECTIONS.map((section, index) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-ink underline decoration-hair underline-offset-4 hover:decoration-blue"
                >
                  {index + 1}. {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <Section id="responsable">
          <p>
            El responsable del tratamiento de tus datos personales es{" "}
            <strong className="font-bold">{LEGAL.legalName}</strong>, con RUC{" "}
            {LEGAL.taxId}, domicilio en {LEGAL.address}, que opera comercialmente
            como {SITE.name}.
          </p>
        </Section>

        <Section id="contacto">
          <p>
            Para cualquier consulta sobre este aviso o sobre el tratamiento de
            tus datos, escríbenos a{" "}
            <strong className="font-bold">{LEGAL.privacyEmail}</strong> o por
            escrito al domicilio señalado arriba. Las coordinaciones del día a
            día sobre un pedido en curso se atienden por el WhatsApp que aparece
            al pie de la página.
          </p>
        </Section>

        <Section id="datos">
          <p>
            Recabamos tus datos <strong className="font-bold">de ti</strong>,
            cuando los escribes en el formulario de pedido o nos los envías por
            WhatsApp. No compramos bases de datos ni obtenemos tus datos de
            terceros.
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong className="font-bold">Identificación y contacto:</strong>{" "}
              nombre y número de celular.
            </li>
            <li>
              <strong className="font-bold">Entrega:</strong> zona de reparto,
              dirección y referencia. Si tu dispositivo lo permite y tú lo
              autorizas, también las coordenadas del punto de entrega — son
              opcionales y solo sirven para que el repartidor te encuentre.
            </li>
            <li>
              <strong className="font-bold">Pedido:</strong> los platos que
              elegiste, sus agregados y las notas que escribas.
            </li>
            <li>
              <strong className="font-bold">Pago:</strong> el método que
              seleccionas. Cuando se habiliten los pagos en línea, los datos de
              la transacción los procesa directamente la pasarela: nosotros no
              recibimos ni almacenamos números de tarjeta.
            </li>
          </ul>
          <p className="mt-3">
            <strong className="font-bold">
              No recabamos datos sensibles
            </strong>{" "}
            —origen étnico, salud, ingresos, convicciones, datos biométricos— ni
            te los pediremos. Si los incluyes por tu cuenta en una nota del
            pedido, se eliminan.
          </p>
        </Section>

        <Section id="alcance">
          <p>
            Al enviar un pedido nos autorizas a tratar tus datos para las
            finalidades necesarias descritas más abajo. Ese consentimiento es
            libre, previo, expreso e informado, y puedes revocarlo en cualquier
            momento sin que ello afecte la legalidad del tratamiento anterior a
            la revocación.
          </p>
          <p className="mt-3">
            Tratamos tus datos observando los principios de legalidad,
            consentimiento, finalidad, proporcionalidad, calidad, seguridad,
            disposición de recurso y nivel de protección adecuado que exige la
            Ley N° 29733.
          </p>
        </Section>

        <Section id="finalidades">
          <h3 className="mt-1 font-display text-lg font-extrabold text-ink">
            A. Finalidades necesarias
          </h3>
          <p className="mt-1">
            Sin ellas no podemos entregarte el pedido:
          </p>
          <ol className="mt-2 list-[lower-roman] space-y-1 pl-6">
            <li>Preparar el pedido y entregarlo en la dirección que indicaste.</li>
            <li>
              Coordinar contigo por WhatsApp o llamada: confirmar el pedido,
              avisarte si falta un plato y anunciar la llegada del repartidor.
            </li>
            <li>Calcular el costo de envío según tu zona de reparto.</li>
            <li>
              Procesar el pago y emitir el comprobante que corresponda.
            </li>
            <li>Atender tus consultas, reclamos y devoluciones.</li>
            <li>
              Cumplir las obligaciones legales, tributarias y contables
              aplicables al negocio.
            </li>
          </ol>

          <h3 className="mt-5 font-display text-lg font-extrabold text-ink">
            B. Finalidades voluntarias
          </h3>
          {VOLUNTARY_PURPOSES.length > 0 ? (
            <>
              <p className="mt-1">
                Puedes negarte a estas sin perder el servicio:
              </p>
              <ol className="mt-2 list-[lower-roman] space-y-1 pl-6">
                {VOLUNTARY_PURPOSES.map((purpose) => (
                  <li key={purpose}>{purpose}</li>
                ))}
              </ol>
              <p className="mt-3">
                Para oponerte a cualquiera de ellas basta con escribirnos al
                correo indicado en este aviso o responder{" "}
                <em>BAJA</em> al mensaje que recibas.
              </p>
            </>
          ) : (
            <p className="mt-1">
              Hoy no tratamos tus datos para ninguna finalidad distinta de
              atender tu pedido:{" "}
              <strong className="font-bold">
                no enviamos publicidad, no elaboramos perfiles de consumo ni
                cedemos tus datos con fines comerciales
              </strong>
              . Si eso cambia, se declarará en este aviso y se te pedirá
              consentimiento por separado antes de hacerlo.
            </p>
          )}
        </Section>

        <Section id="conservacion">
          <p>
            Hoy el pedido se transmite por WhatsApp y no se guarda en una base de
            datos propia: los datos viven en esa conversación y en los registros
            operativos del negocio. Cuando se habilite el sistema de pedidos,
            conservaremos tus datos mientras dure la relación comercial y,
            después, durante los plazos que exijan las normas tributarias y
            contables. Vencidos esos plazos se eliminan o se anonimizan.
          </p>
        </Section>

        <Section id="limitacion">
          <p>
            Solo tratamos los datos que necesitamos para las finalidades
            declaradas, y solo accede a ellos el personal que participa en la
            preparación, el reparto y la atención al cliente. No vendemos ni
            alquilamos tus datos personales a nadie.
          </p>
        </Section>

        <Section id="transferencias">
          <p>
            Para operar necesitamos apoyarnos en terceros que tratan datos por
            nuestra cuenta y bajo nuestras instrucciones:
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong className="font-bold">WhatsApp (Meta Platforms):</strong>{" "}
              el canal por el que llega tu pedido. Al usarlo, tu mensaje se
              procesa en servidores fuera del Perú, conforme a las políticas de
              ese proveedor.
            </li>
            <li>
              <strong className="font-bold">Repartidores:</strong> reciben tu
              nombre, celular y dirección, únicamente para entregarte el pedido.
            </li>
            <li>
              <strong className="font-bold">Pasarela de pagos:</strong> cuando se
              habiliten los pagos en línea, procesará la transacción como
              responsable de sus propios datos.
            </li>
            <li>
              <strong className="font-bold">
                Proveedor de facturación y punto de venta:
              </strong>{" "}
              cuando se integre, para emitir comprobantes electrónicos.
            </li>
          </ul>
          <p className="mt-3">
            Estas transferencias son las imprescindibles para ejecutar el
            servicio que solicitaste. Cualquier otra requerirá tu consentimiento
            previo, salvo los supuestos que la ley exceptúa.
          </p>
        </Section>

        <Section id="derechos">
          <p>
            La Ley N° 29733 te reconoce los derechos de{" "}
            <strong className="font-bold">
              información, acceso, actualización, rectificación, inclusión,
              supresión (cancelación) y oposición
            </strong>{" "}
            —conocidos como derechos ARCO—, además del derecho a un tratamiento
            objetivo y a la portabilidad de tus datos.
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong className="font-bold">Acceso:</strong> saber qué datos
              tuyos tenemos y cómo los tratamos.
            </li>
            <li>
              <strong className="font-bold">
                Actualización, rectificación e inclusión:
              </strong>{" "}
              corregir lo inexacto, incompleto o desactualizado.
            </li>
            <li>
              <strong className="font-bold">Supresión:</strong> eliminar tus
              datos cuando ya no sean necesarios o retires tu consentimiento.
            </li>
            <li>
              <strong className="font-bold">Oposición:</strong> pedir que
              dejemos de tratarlos, total o parcialmente, por un motivo
              legítimo.
            </li>
          </ul>
        </Section>

        <Section id="ejercicio">
          <p>
            Envía tu solicitud a{" "}
            <strong className="font-bold">{LEGAL.privacyEmail}</strong>, o por
            escrito a {LEGAL.address}. Para poder atenderte, indícanos:
          </p>
          <ol className="mt-2 list-[lower-roman] space-y-1 pl-6">
            <li>tu nombre completo y número de documento de identidad;</li>
            <li>
              un correo, dirección u otro medio por donde responderte;
            </li>
            <li>
              copia de tu documento de identidad o del poder, si actúas por
              medio de un representante;
            </li>
            <li>
              qué derecho quieres ejercer y sobre qué datos, de forma clara y
              precisa.
            </li>
          </ol>
          <p className="mt-3">
            Responderemos las solicitudes de{" "}
            <strong className="font-bold">acceso</strong> en un plazo máximo de{" "}
            {ARCO_DEADLINES.access} días hábiles, y las de rectificación,
            supresión y oposición en {ARCO_DEADLINES.other} días hábiles,
            contados desde que recibimos la solicitud completa. El ejercicio de
            estos derechos es gratuito.
          </p>
        </Section>

        <Section id="seguridad">
          <p>
            El sitio se sirve íntegramente sobre HTTPS y aplicamos medidas
            técnicas, organizativas y legales razonables para proteger tus datos
            frente a pérdida, uso indebido o acceso no autorizado. Ninguna medida
            es infalible: si ocurriera un incidente que afecte tus datos, te
            informaremos y notificaremos a la autoridad conforme a la norma.
          </p>
        </Section>

        <Section id="almacenamiento">
          <p>
            Esta web{" "}
            <strong className="font-bold">
              no usa cookies publicitarias, píxeles de seguimiento ni
              herramientas de analítica
            </strong>{" "}
            que te identifiquen o sigan entre sitios.
          </p>
          <p className="mt-3">
            Lo único que se guarda en tu navegador es tu carrito, mediante el
            almacenamiento local del propio dispositivo, para que tu pedido no se
            pierda si recargas la página. Esa información se queda en tu
            navegador, no nos llega, no contiene datos de identificación y puedes
            borrarla vaciando el carrito o limpiando los datos del sitio desde
            tu navegador.
          </p>
        </Section>

        <Section id="menores">
          <p>
            El servicio está dirigido a personas mayores de 18 años. No recabamos
            deliberadamente datos de menores de edad. Si detectamos que un dato
            corresponde a un menor sin la autorización que exige la ley, lo
            eliminaremos.
          </p>
        </Section>

        <Section id="cambios">
          <p>
            Podemos actualizar este aviso ante cambios normativos, nuevas
            funcionalidades del servicio o modificaciones en la forma de tratar
            los datos. La versión vigente será siempre la publicada en esta
            página, con su fecha de actualización al pie. Si el cambio afecta las
            finalidades para las que diste tu consentimiento, te lo comunicaremos
            antes de aplicarlo.
          </p>
        </Section>

        <Section id="reclamos">
          <p>
            Si consideras que hemos vulnerado tus derechos, puedes presentar un
            reclamo ante la{" "}
            <strong className="font-bold">
              Autoridad Nacional de Protección de Datos Personales
            </strong>{" "}
            del Ministerio de Justicia y Derechos Humanos. Te agradeceremos
            escribirnos primero: casi todo se resuelve más rápido por correo.
          </p>
        </Section>

        <p className="mt-10 border-t-2 border-hair pt-4 text-sm font-bold tracking-wide text-muted uppercase">
          Última actualización: {LEGAL.updatedAt}
        </p>
      </main>

      <SiteFooter />
    </>
  );
}

/**
 * Section titles, declared once. `Section` looks its heading up here instead of
 * taking it as a prop, so the table of contents and the headings cannot drift
 * apart, and `SectionId` makes an anchor to a section that doesn't exist a type
 * error rather than a link that silently goes nowhere.
 */
const SECTIONS = [
  { id: "responsable", title: "Responsable del tratamiento" },
  { id: "contacto", title: "Cómo contactarnos" },
  { id: "datos", title: "Datos personales que se recaban" },
  { id: "alcance", title: "Alcance y consentimiento" },
  { id: "finalidades", title: "Finalidades del tratamiento" },
  { id: "conservacion", title: "Plazo de conservación" },
  { id: "limitacion", title: "Limitación del uso y la divulgación" },
  { id: "transferencias", title: "Encargados y flujo transfronterizo" },
  { id: "derechos", title: "Tus derechos" },
  { id: "ejercicio", title: "Cómo ejercer tus derechos" },
  { id: "seguridad", title: "Seguridad de tus datos" },
  {
    id: "almacenamiento",
    title: "Almacenamiento local (no usamos cookies de rastreo)",
  },
  { id: "menores", title: "Menores de edad" },
  { id: "cambios", title: "Modificaciones a este aviso" },
  { id: "reclamos", title: "Reclamos ante la autoridad" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

const SECTION_TITLE = new Map<SectionId, string>(
  SECTIONS.map((section) => [section.id, section.title]),
);

function Section({
  id,
  children,
}: {
  id: SectionId;
  children: React.ReactNode;
}) {
  const title = SECTION_TITLE.get(id);

  return (
    <section
      id={id}
      aria-labelledby={`h-${id}`}
      // scroll-mt keeps the heading clear of the viewport edge when the table
      // of contents jumps to it.
      className="scroll-mt-6 pt-8"
    >
      <h2
        id={`h-${id}`}
        className="font-display text-xl font-extrabold tracking-tight text-blue-ink sm:text-2xl"
      >
        {title}
      </h2>
      <div className="mt-2 space-y-0 text-base leading-relaxed text-ink">
        {children}
      </div>
    </section>
  );
}
