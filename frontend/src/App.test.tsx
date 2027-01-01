import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { App } from "./App";

const roleCases = [
  {
    role: "student",
    menu: "Student",
    heading: "Students portal",
  },
  {
    role: "class-representative",
    menu: "Class representative",
    heading: "Class representative portal",
  },
  {
    role: "professor",
    menu: "Professor",
    heading: "Professors portal",
  },
  {
    role: "administration",
    menu: "Administration",
    heading: "Administration portal",
  },
] as const;

describe("unified role-aware application shell", () => {
  afterEach(cleanup);

  it.each(roleCases)(
    "renders the $role menu and page",
    ({ role, menu, heading }) => {
      render(<App role={role} />);

      expect(screen.getByRole("navigation", { name: "Main menu" })).toBeTruthy();
      expect(screen.getByRole("link", { name: menu })).toBeTruthy();
      expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
    },
  );
});
