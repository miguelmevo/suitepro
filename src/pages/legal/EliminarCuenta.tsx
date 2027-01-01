import { Link } from "react-router-dom";

/** Página pública que exigen las tiendas: cómo pedir la eliminación de la cuenta sin instalar la app. */
export function EliminarCuenta() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6 text-foreground">
        <div className="flex gap-4 text-sm">
          <Link to="/" className="text-primary hover:underline">← Volver a SuitePro</Link>
          <Link to="/privacidad" className="text-muted-foreground hover:underline">Política de Privacidad</Link>
        </div>

        <h1 className="text-2xl font-bold">Eliminar tu cuenta de SuitePro</h1>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Desde la app o la web</h2>
          <ol className="list-decimal pl-5 space-y-1">
            <li>Inicia sesión en SuitePro.</li>
            <li>Entra a <strong>Mi Cuenta</strong>.</li>
            <li>En <strong>Eliminar cuenta</strong>, toca <strong>Eliminar mi cuenta</strong>.</li>
            <li>Escribe ELIMINAR para confirmar.</li>
          </ol>
          <p>La cuenta se elimina en el momento y no se puede recuperar.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Si no puedes entrar</h2>
          <p>
            Escribe a{" "}
            <a className="text-primary hover:underline" href="mailto:contacto@suitepro.org?subject=Eliminar%20mi%20cuenta">
              contacto@suitepro.org
            </a>{" "}
            desde el correo de tu cuenta, con el asunto "Eliminar mi cuenta". Respondemos en un plazo máximo de 30 días
            corridos.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Qué se elimina</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Tu acceso: correo y contraseña.</li>
            <li>Tu perfil, roles y permisos.</li>
            <li>Tus sesiones, registros de uso y los datos de tu teléfono para notificaciones.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Qué se conserva</h2>
          <p>
            Tu ficha de participante y el historial de asignaciones pertenecen a tu congregación y quedan desvinculados
            de tu cuenta. Para que también se eliminen tus datos de la ficha, pídelo al administrador de tu congregación o
            escribe a contacto@suitepro.org.
          </p>
          <p>Si eres el único administrador de una congregación, primero debes asignar el rol a otra persona.</p>
        </section>
      </div>
    </div>
  );
}
