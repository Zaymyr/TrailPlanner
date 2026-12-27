"use client";

import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { handOverToolCourse, type ToolCourse } from "../../lib/tool-course";

/**
 * Link to a public tool that opens on this course. The course travels in the session storage,
 * so every page of the site keeps linking to the one clean URL of the tool.
 */
export function ToolCourseLink({
  href,
  course,
  className,
  children,
}: {
  href: string;
  course: ToolCourse;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href as Route} className={className} onClick={() => handOverToolCourse(course)}>
      {children}
    </Link>
  );
}
