@issue-53
Feature: Compare index order and comparison closing CTAs
  As a visitor reading Apso comparison guides
  I want Supabase listed first and a closing CTA tailored to each comparison
  So that I see the primary comparison first and a relevant next step on each page

  @ui @smoke @positive
  Scenario: [53.1] List the Supabase comparison first on the compare index
    When I render "/compare" with CompareIndex
    Then the first comparison link is "/compare/supabase"
    And the first comparison title is "Apso vs Supabase"

  @ui @regression @positive
  Scenario: [53.2] Keep the relative order of the other six comparisons
    When I render "/compare" with CompareIndex
    Then the comparison links appear in the order "/compare/supabase", "/compare/agent-written-backend", "/compare/firebase", "/compare/appwrite", "/compare/hasura", "/compare/xano", "/compare/convex"

  @ui @critical @positive
  Scenario: [53.3] Show a Supabase-specific closing CTA on the Supabase comparison
    When I render "/compare/supabase" with ComparePage
    And I inspect the closing PageCta section containing "Our pack has your back end."
    Then the closing CTA heading is "Move past per-table policies on Supabase"
    And the closing CTA description is "Describe each change in one schema file and generate the TypeScript tenant guard with the service code when an entity declares scopeBy. Bring the next feature on your list to a 20-minute demo."
    And the closing CTA primary link text is "Book a 20-minute demo"
    And the closing CTA primary link href is "/contact"
    And the closing CTA secondary link text is "Read the docs"
    And the closing CTA secondary link href is "https://docs.apso.ai"

  @ui @regression @positive
  Scenario: [53.4] Give each of the seven comparisons a unique closing CTA title and complete CTA fields
    When I render each of the seven "/compare/<slug>" pages with ComparePage
    And I inspect the closing PageCta section containing "Our pack has your back end." on each page
    Then all seven closing CTA headings are non-empty and unique
    And none of the seven closing CTA headings is "Give your agent Apso's backend expertise"
    And the headings for "supabase", "firebase", "appwrite", "hasura", "xano", and "convex" contain their competitor name
    And the heading for "agent-written-backend" contains "agent"
    And all seven closing CTA descriptions are non-empty and unique
    And none of the seven closing CTA descriptions is "Connect Apso to Claude or Codex, give the agent Apso's rules and workflows, and review a consistent backend your team can extend and deploy anywhere."
    And every closing CTA primary link text is "Book a 20-minute demo"
    And every closing CTA primary link href is "/contact"
    And every closing CTA secondary link text is "Read the docs"
    And every closing CTA secondary link href is "https://docs.apso.ai"

  @ui @regression @negative
  Scenario: [53.5] Show the default closing CTA when a comparison has no CTA fields
    When CompareLayout renders a comparison with no CTA fields
    Then the closing CTA heading is "Give your agent Apso's backend expertise"
    And the closing CTA description is "Connect Apso to Claude or Codex, give the agent Apso's rules and workflows, and review a consistent backend your team can extend and deploy anywhere."
    And the closing CTA primary link text is "Start building"
    And the closing CTA primary link href is "https://app.apso.cloud"

  @ui @edge-case @positive
  Scenario: [53.6] Use default PageCta text for omitted optional CTA fields
    When CompareLayout renders a comparison with only ctaTitle set to "Custom compare heading"
    Then the closing CTA heading is "Custom compare heading"
    And the closing CTA description is "Connect Apso to Claude or Codex, give the agent Apso's rules and workflows, and review a consistent backend your team can extend and deploy anywhere."
    And the closing CTA primary link text is "Start building"
    And the closing CTA primary link href is "https://app.apso.cloud"
    And the closing CTA secondary link text is "Read the docs"
    And the closing CTA secondary link href is "https://docs.apso.ai"

  @ui @edge-case @negative
  Scenario: [53.7] Fall back to default PageCta values for empty or whitespace-only CTA fields
    When CompareLayout renders a comparison with each CTA field set to "" or "   "
    Then the closing CTA heading is "Give your agent Apso's backend expertise"
    And the closing CTA description is "Connect Apso to Claude or Codex, give the agent Apso's rules and workflows, and review a consistent backend your team can extend and deploy anywhere."
    And the closing CTA primary link text is "Start building"
    And the closing CTA primary link href is "https://app.apso.cloud"

  @ui @regression @positive
  Scenario: [53.8] Override each optional CTA field independently and trim surrounding whitespace
    When CompareLayout renders one case per field with a space-padded value and omits the other three fields
    Then "  Custom title  " sets the heading to "Custom title" while description, primary text, and primary href stay default
    And "  Custom description  " sets the description to "Custom description" while heading, primary text, and primary href stay default
    And "  See a demo  " sets the primary link text to "See a demo" while heading, description, and primary href stay default
    And "  /contact  " sets the primary link href to "/contact" while heading, description, and primary text stay default
