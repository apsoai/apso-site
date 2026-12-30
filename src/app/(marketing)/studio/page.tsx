import type { Metadata } from "next";
import {
  Cloud,
  Cpu,
  Download,
  GitCompareArrows,
  ShieldCheck,
  SunMoon,
  TerminalSquare,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CodeBlock } from "@/components/ui/code-block";
import { Container } from "@/components/ui/container";
import { Section } from "@/components/ui/section";
import { PageCta } from "@/components/marketing/page-cta";
import { PageHero } from "@/components/marketing/page-hero";
import { DOCS_URL, STUDIO_DOWNLOAD_URL } from "@/lib/constants";

const PAGE_TITLE = "Apso Studio for macOS";
const PAGE_DESCRIPTION =
  "Apso Studio is a macOS desktop client for local PostgreSQL, MySQL, SQLite, and Apso Cloud databases. It includes safe row edits, schema drift checks, and MCP tools.";

export const metadata: Metadata = {
  alternates: { canonical: "/studio" },
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
};

const features = [
  {
    icon: TerminalSquare,
    title: "SQL editor",
    description:
      "Write SQL queries across your connected databases. Configure font size, word wrap, and row limits in Settings.",
  },
  {
    icon: ShieldCheck,
    title: "Data grid with PK protection",
    description:
      "Inspect table rows with primary-key verification and transaction rollback on mismatch. System schemas reject direct writes.",
  },
  {
    icon: GitCompareArrows,
    title: "Schema diff and drift checks",
    description:
      "Compare live database tables against your .apsorc model. Detect unexpected changes before you apply migrations.",
  },
  {
    icon: Cloud,
    title: "Local databases and Apso Cloud",
    description:
      "Connect local PostgreSQL, MySQL, and SQLite databases. Inspect deployed Apso Cloud services in the same desktop window.",
  },
  {
    icon: Cpu,
    title: "Built-in MCP server",
    description:
      "Expose safe database inspection tools to coding agents through the Model Context Protocol. Keep query execution visible in one place.",
  },
  {
    icon: SunMoon,
    title: "Dark and light themes",
    description:
      "Switch between dark and light themes at any time. Studio stores your theme and editor defaults locally.",
  },
] as const;

const installSteps = [
  {
    step: "1",
    title: "Copy the app to Applications",
    body: "Download APSO-Studio-macos-universal.dmg. Open the disk image. Drag APSO Studio.app into your Applications folder.",
  },
  {
    step: "2",
    title: "Allow macOS Gatekeeper to open the app",
    body: "Right-click APSO Studio.app in Applications. Select Open in the menu. Confirm the launch in the macOS dialog. If macOS still blocks the app, run this command in Terminal.",
    command: 'xattr -cr "/Applications/APSO Studio.app"',
  },
  {
    step: "3",
    title: "Connect a database or Apso Cloud service",
    body: "Open APSO Studio from Applications. Add a local PostgreSQL, MySQL, or SQLite connection. You can also connect your Apso Cloud services.",
  },
] as const;

const releaseSpecs = [
  { label: "Installer", value: "APSO-Studio-macos-universal.dmg" },
  { label: "Platform", value: "macOS (Apple Silicon + Intel universal)" },
  { label: "Local engines", value: "PostgreSQL, MySQL, SQLite" },
  { label: "Cloud access", value: "Apso Cloud services via query proxy" },
  { label: "Signing status", value: "Unsigned build (notarization planned)" },
] as const;

const checksumUrl = STUDIO_DOWNLOAD_URL.endsWith(".dmg") ? `${STUDIO_DOWNLOAD_URL}.sha256` : null;

export default function StudioPage() {
  return (
    <>
      <PageHero
        top={<Badge variant="brand">macOS Universal (Apple Silicon + Intel)</Badge>}
        title="Inspect, query, and diff your databases in Apso Studio"
        description="Apso Studio is a native macOS desktop client for local PostgreSQL, MySQL, SQLite, and Apso Cloud databases. It provides primary-key protection, schema drift checks, and MCP tools."
        actions={
          <>
            <Button href={STUDIO_DOWNLOAD_URL} external size="lg">
              <Download aria-hidden="true" className="mr-2 h-4 w-4" />
              Download for macOS
            </Button>
            <Button href="#install" variant="outline" size="lg">
              macOS install guide
            </Button>
          </>
        }
        meta={[
          "Universal .dmg for Apple Silicon and Intel",
          "PostgreSQL, MySQL, SQLite, and Apso Cloud",
          "Unsigned preview release",
        ]}
        visual={
          <Card padding="lg" className="shadow-[0_12px_32px_rgba(17,24,39,0.06)]">
            <div className="flex items-center justify-between gap-4 border-b border-line-1 pb-4">
              <div>
                <p className="font-display text-[20px] font-bold text-fg-1">Apso Studio</p>
                <p className="mt-1 text-[14px] text-fg-4">Desktop release details</p>
              </div>
              <Badge variant="amber">Unsigned macOS build</Badge>
            </div>
            <dl className="divide-y divide-line-1 text-[14px]">
              {releaseSpecs.map(({ label, value }) => (
                <div
                  key={label}
                  className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <dt className="font-medium text-fg-4">{label}</dt>
                  <dd className="font-mono text-[13px] text-fg-1 sm:text-right">{value}</dd>
                </div>
              ))}
              {checksumUrl && (
                <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <dt className="font-medium text-fg-4">Verification</dt>
                  <dd className="sm:text-right">
                    <a
                      href={checksumUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[13px] font-medium text-brand hover:text-brand-hover hover:underline"
                    >
                      SHA-256 checksum
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </Card>
        }
      />

      <Section bg="gray">
        <Container>
          <div className="max-w-[720px]">
            <h2 className="font-display text-[30px] font-extrabold leading-tight text-fg-1 md:text-[36px]">
              One workspace for local databases and Apso Cloud
            </h2>
            <p className="mt-4 text-[17px] leading-[1.6] text-fg-4">
              Apso Studio keeps query execution, safe table edits, schema drift checks, and MCP access together in a native desktop app.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <Card key={title} className="flex flex-col gap-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-[8px] border border-brand/15 bg-brand-soft text-brand">
                  <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <div>
                  <h3 className="font-display text-[20px] font-bold leading-snug text-fg-1">{title}</h3>
                  <p className="mt-2 text-[15px] leading-[1.6] text-fg-4">{description}</p>
                </div>
              </Card>
            ))}
          </div>
        </Container>
      </Section>

      <Section bg="white" id="install">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-16">
            <div>
              <Badge variant="amber">Unsigned macOS installer</Badge>
              <h2 className="mt-4 font-display text-[30px] font-extrabold leading-tight text-fg-1 md:text-[36px]">
                Install Apso Studio in three steps
              </h2>
              <p className="mt-4 text-[16px] leading-[1.6] text-fg-4">
                This universal macOS package supports both Apple Silicon and Intel Macs. Apple Developer ID signing and notarization will arrive in a later update.
              </p>
              <p className="mt-3 text-[15px] leading-[1.6] text-fg-4">
                Because this build is unsigned, macOS Gatekeeper blocks the first open until you approve the app or clear its quarantine attribute.
              </p>
              <div className="mt-6">
                <Button href={STUDIO_DOWNLOAD_URL} external>
                  <Download aria-hidden="true" className="mr-2 h-4 w-4" />
                  Download for macOS
                </Button>
              </div>
            </div>

            <ol className="space-y-4">
              {installSteps.map(({ step, title, body, ...rest }) => (
                <li key={step}>
                  <Card>
                    <div className="flex items-start gap-4">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft font-display text-[15px] font-bold text-brand">
                        {step}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-[20px] font-bold text-fg-1">{title}</h3>
                        <p className="mt-2 text-[15px] leading-[1.6] text-fg-3">{body}</p>
                        {"command" in rest && rest.command && (
                          <div className="mt-4">
                            <CodeBlock language="bash" filename="Terminal">
                              {rest.command}
                            </CodeBlock>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </Section>

      <PageCta
        title="Inspect every database behind your Apso services"
        description="Download the universal macOS installer for Apso Studio, or read the documentation to connect your first service."
        primaryLabel="Download for macOS"
        primaryHref={STUDIO_DOWNLOAD_URL}
        secondaryLabel="Read the docs"
        secondaryHref={DOCS_URL}
      />
    </>
  );
}
