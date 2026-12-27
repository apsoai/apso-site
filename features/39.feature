@issue-39
Feature: MCP launch copy on the marketing site
  As a developer evaluating Apso
  I want accurate MCP copy on the feature list, pricing page, FAQ, and llms.txt
  So that I know how my users connect to my API and which providers and clients are verified

  @ui @smoke @positive
  Scenario: [39.1] Feature list presents the MCP server for end users
    When a reader views the `SPECS` list in `src/components/sections/feature-grid.tsx`
    Then the list contains a row titled "MCP server"
    And the row says that when auth is configured, users use the same identity provider and permissions with no new UI to build
    And the row says access rules are enforced in the API
    And the row titled "No lock-in. You own the code." remains the last row

  @ui @smoke @positive
  Scenario: [39.2] Pricing page places MCP accurately across plans and tiers
    When a reader views `src/components/marketing/pricing-plans.tsx`
    Then `servicePillars` contains an entry titled "MCP server"
    And the entry says that with auth configured, users call the same API with their own login and permissions and no new UI to build
    And the entry says access rules are enforced in the API and you turn it on in the schema
    And the `Free` plan features list contains "Database, REST API, and MCP server in every service"
    And `Pro` contains "Everything in Free", `Team` contains "Everything in Pro", and `Business` contains "Everything in Team"

  @ui @critical @positive
  Scenario: [39.3] Pricing page names all five verified identity providers with the Supabase ES256 requirement
    When a reader views `serviceIncludes` in `src/components/marketing/pricing-plans.tsx`
    Then the auth item is "Bring your own auth: Better Auth, Auth0, Clerk, Amazon Cognito, or Supabase Auth (ES256)"
    And the auth item names no unverified provider such as Firebase, Okta, or WorkOS

  @ui @critical @positive
  Scenario: [39.4] FAQ explains the service MCP endpoint with verified facts
    When a reader views `technicalQuestions` in `src/app/(marketing)/faq/page.tsx`
    Then `technicalQuestions` contains a question "Can my users connect their own AI client to my API with MCP?"
    And the answer states that `/mcp` requires an `auth` block and that without one only `/mcp/internal` is available for the team
    And the answer distinguishes `/mcp` for end users from the coding-agent MCP server
    And the answer says you opt in per entity in `.apsorc` with no new UI to build
    And the answer says users sign in with the same identity provider and permissions and rules are enforced in the API layer, not in the database
    And the answer states that generated TypeScript services completed OAuth and tool calls on Apso staging with the MCP TypeScript SDK across Better Auth, Clerk, Auth0, Amazon Cognito, and hosted Supabase Auth
    And the answer states specifically that hosted Supabase Auth requires an active ES256 key and HS256 is not supported

  @ui @regression @positive
  Scenario: [39.5] llms.txt matches the updated MCP framing
    When a reader requests `/llms.txt` implemented in `src/app/llms.txt/route.ts`
    Then the service summary line says users' MCP clients call the same API with their own login and permissions once auth is configured, with no new UI to build
    And the line says access rules are enforced in the API

  @ui @critical @negative
  Scenario: [39.6] MCP copy omits unverified clients
    When a test checks the MCP row in `feature-grid.tsx`, the MCP pillar in `pricing-plans.tsx`, the new FAQ MCP entry, and the MCP line in `llms.txt/route.ts`
    Then none of those blocks contain "ChatGPT", "OpenAI", "Claude Desktop", "Cursor", or "Windsurf" (case-insensitive)

  @ui @critical @negative
  Scenario: [39.7] MCP copy makes no row-level security or request cap claim
    When a test checks the MCP row in `feature-grid.tsx`, the MCP pillar in `pricing-plans.tsx`, the new FAQ MCP entry, and the MCP line in `llms.txt/route.ts`
    Then none of those blocks contain "row-level security" or "RLS" (case-insensitive)
    And none of those blocks contain a request cap claim or an "unlimited requests" claim (case-insensitive)

  @ui @regression @negative
  Scenario: [39.8] New and updated copy contains no em dashes or double hyphens
    When a test checks the MCP row in `feature-grid.tsx`, the MCP pillar and auth item in `pricing-plans.tsx`, the new FAQ MCP entry, and the MCP line in `llms.txt/route.ts`
    Then none of those strings contain the em dash character "—" or "--"

  @ui @critical @edge-case
  Scenario: [39.9] FAQ topic count and JSON-LD stay aligned with visible FAQ entries
    When a reader views `src/app/(marketing)/faq/page.tsx`
    Then `technicalQuestions` contains 6 items
    And `topics` computes `count` from `items.length`
    And `JsonLd` calls `faqPageSchema(groups.flatMap((g) => g.items))`

  @ui @critical @edge-case
  Scenario: [39.10] Claude Code is mentioned only with its verified scope
    When a test checks the new FAQ MCP entry in `src/app/(marketing)/faq/page.tsx`
    Then if the answer mentions "Claude", it specifies Claude Code passed locally with self-hosted Better Auth
    And it states that Claude Code compatibility on staging is not verified yet
    And the MCP copy in `feature-grid.tsx`, `pricing-plans.tsx`, and `llms.txt/route.ts` does not claim Claude support

  @ui @regression @edge-case
  Scenario: [39.11] Out-of-scope pricing copy remains unchanged
    When a reader views `src/components/marketing/pricing-plans.tsx`
    Then the `Free` plan still keeps the existing text tracked in `apsoai/apso-site#44`
    And `serviceTiers` still keeps the compute specs "20 requests a second", "50 requests a second", "150 requests a second", and "400 requests a second"
