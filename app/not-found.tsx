import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-16 text-center">
      <Image
        src="/mascota.png"
        alt=""
        width={110}
        height={110}
        className="mx-auto"
      />
      <h1 className="mt-4 font-display text-3xl font-extrabold text-ink">
        No encontramos esta página
      </h1>
      <p className="mt-2 text-muted">
        Puede que el enlace esté viejo o mal escrito.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-12 items-center rounded-full bg-blue-deep px-6 font-extrabold text-paper"
      >
        Ir al menú
      </Link>
    </div>
  );
}
