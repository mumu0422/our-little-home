import type { ReactNode } from 'react';

interface PageHeadingProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  aside?: ReactNode;
}

export function PageHeading({ eyebrow, title, subtitle, aside }: PageHeadingProps) {
  return (
    <header className="page-heading">
      <div className="page-heading__copy">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="page-heading__title">{title}</h1>
        <p className="page-heading__subtitle">{subtitle}</p>
      </div>
      {aside ? <div className="page-heading__aside">{aside}</div> : null}
    </header>
  );
}
