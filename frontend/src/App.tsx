import type { ComponentType } from "react";

import {
  AdministrationFeature,
  administrationMenuLabel,
} from "./features/administration/AdministrationFeature";
import {
  ClassRepresentativeFeature,
  classRepresentativeMenuLabel,
} from "./features/class-representative/ClassRepresentativeFeature";
import {
  ProfessorFeature,
  professorMenuLabel,
} from "./features/professor/ProfessorFeature";
import {
  StudentFeature,
  studentMenuLabel,
} from "./features/student/StudentFeature";
import type { UserRole } from "./features/user-role";

const roleViews: Record<
  UserRole,
  { menuLabel: string; Page: ComponentType }
> = {
  student: { menuLabel: studentMenuLabel, Page: StudentFeature },
  "class-representative": {
    menuLabel: classRepresentativeMenuLabel,
    Page: ClassRepresentativeFeature,
  },
  professor: { menuLabel: professorMenuLabel, Page: ProfessorFeature },
  administration: {
    menuLabel: administrationMenuLabel,
    Page: AdministrationFeature,
  },
};

export function App({ role }: { role: UserRole }) {
  const { menuLabel, Page } = roleViews[role];

  return (
    <>
      <header className="app-header">
        <a className="app-brand" href="/">
          University Platform
        </a>
        <nav aria-label="Main menu">
          <a aria-current="page" href="/">
            {menuLabel}
          </a>
        </nav>
      </header>
      <main>
        <Page />
      </main>
    </>
  );
}
