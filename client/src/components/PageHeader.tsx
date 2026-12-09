import type { ReactNode } from 'react';

interface Props {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}

/**
 * Cabecera común de pantalla.
 * En móvil se muestra como banda azul; en escritorio como tarjeta blanca.
 */
export function PageHeader({ eyebrow, title, subtitle, actions, children }: Props) {
  return (
    <header className="page-hero">
      <div className="page-hero-head">
        <div className="page-hero-text">
          {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
          <h1>{title}</h1>
          {subtitle ? <p className="page-hero-sub">{subtitle}</p> : null}
        </div>
        {actions ? <div className="hero-actions no-print">{actions}</div> : null}
      </div>
      {children ? <div className="page-hero-extra">{children}</div> : null}
    </header>
  );
}
