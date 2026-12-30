@issue-39
Feature: MCP launch copy on the marketing site
  As a developer evaluating Apso
  I want accurate MCP copy on the feature list, pricing page, FAQ, and llms.txt
  So that I know how my users connect to my API and which providers and clients are verified

  @ui @smoke @positive
  Scenario: [39.1] Feature list presents the MCP server for end users
    When a reader views the `SPECS` list in `src/components/sections/feature-grid.tsx`
    Then the list contains a row titled "MCP server"
    And the row explains how to expose selected entities as MCP tools
    And it says Apso applies existing authentication and access rules
    And the row titled "No lock-in. You own the code." remains the last row

  @ui @smoke @positive
  Scenario: [39.2] Pricing page places MCP accurately across plans and tiers
    When a reader views `src/components/marketing/pricing-plans.tsx`
    Then `servicePillars` contains an entry titled "MCP server"
    And the entry explains how to expose MCP tools through the schema
    And it says users keep their login and API permissions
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
    And the answer explains how to select entities in .apsorc
    And users sign in with their existing account
    And the API enforces user permissions
    And the answer omits the provider test report

  @ui @regression @positive
  Scenario: [39.5] llms.txt matches the updated MCP framing
    When a reader requests `/llms.txt` implemented in `src/app/llms.txt/route.ts`
    Then the summary explains how to configure authentication and select entities for /mcp
    And it says the API enforces user permissions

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
  Scenario: [39.10] Reserve client test results for documentation
    When a reader views the MCP copy on the site
    Then the copy makes no claims about Claude or staging tests

  @ui @regression @edge-case
  Scenario: [39.11] Out-of-scope pricing copy remains unchanged
    When a reader views `src/components/marketing/pricing-plans.tsx`
    Then the `Free` plan still keeps the existing text tracked in `apsoai/apso-site#44`
    And `serviceTiers` still keeps the compute specs "20 requests a second", "50 requests a second", "150 requests a second", and "400 requests a second"
