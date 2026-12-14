// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { ArrowRight } from "lucide-react";
import { describe, expect, it } from "vitest";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { Separator } from "@/components/ui/separator";

describe("Feedback and layout primitives", () => {
  it("maps alert variants to appropriate ARIA live roles", () => {
    render(
      <div>
        <Alert variant="danger">
          <AlertTitle>Invalid booking</AlertTitle>
          <AlertDescription>Check pickup time.</AlertDescription>
        </Alert>
        <Alert variant="success">
          <AlertTitle>Confirmed</AlertTitle>
          <AlertDescription>Chauffeur assigned.</AlertDescription>
        </Alert>
      </div>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Invalid booking");
    expect(screen.getByRole("status")).toHaveTextContent("Confirmed");
  });

  it("applies RTL mirroring to DirectionalIcon and semantic card/badge structure", () => {
    const { container } = render(
      <Card surface="ivory">
        <CardHeader>
          <Badge variant="brand" surface="light">
            Corporate
          </Badge>
          <CardTitle>Executive Fleet</CardTitle>
          <CardDescription>Dedicated account support.</CardDescription>
        </CardHeader>
        <Separator decorative={false} orientation="horizontal" />
        <CardContent>
          <DirectionalIcon icon={ArrowRight} label="Continue" />
        </CardContent>
      </Card>,
    );

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Executive Fleet",
    );
    expect(screen.getByRole("separator")).toHaveAttribute(
      "aria-orientation",
      "horizontal",
    );
    const icon = screen.getByRole("img", { name: "Continue" });
    expect(icon.getAttribute("class")).toContain("rtl:rotate-180");
    expect(container.firstChild).toHaveClass("surface-ivory");
  });
});
