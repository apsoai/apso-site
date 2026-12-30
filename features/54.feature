@issue-54
Feature: Comparison source links and dated pricing rows
  As a developer reading a comparison article
  I want verifiable repository links and dated pricing information
  So that I can check Apso claims before I choose a backend

  @ui @smoke @positive
  Scenario: [54.1] Show a Verify it block with the CLI link on the Supabase comparison
    Given I open "/compare/supabase"
    Then the page shows a "Verify it" section
    And the "Verify it" section contains a link to "https://github.com/apsoai/cli"

  @ui @critical @positive
  Scenario: [54.2] Show the CLI and three template repository links on all 7 comparisons
    Given I open each of the 7 comparison pages in "src/content/compare/"
    Then each page shows one "Verify it" section
    And each "Verify it" section contains a link to "https://github.com/apsoai/cli"
    And each "Verify it" section contains a link to "https://github.com/apsoai/service-template-ts"
    And each "Verify it" section contains a link to "https://github.com/apsoai/service-template-python"
    And each "Verify it" section contains a link to "https://github.com/apsoai/service-template-go"

  @ui @critical @positive
  Scenario: [54.3] Open each Verify it link in a new tab with noopener noreferrer
    Given I open each of the 7 comparison pages in "src/content/compare/"
    Then each anchor inside the "Verify it" section has target "_blank"
    And each anchor inside the "Verify it" section has rel "noopener noreferrer"

  @ui @critical @positive
  Scenario: [54.4] Show a dated pricing row with source links on each competitor comparison
    Given I open each of the 6 competitor comparison pages
    Then the "Side by side" table ends with exactly one "Pricing" row
    And the first cell of that row matches "Pricing (checked YYYY-MM-DD)"
    And the Apso cell includes additive pricing from "src/components/marketing/pricing-plans.tsx" with the "$10/mo" Pro and Team credit and a link to "/pricing"
    And the competitor cell includes a link to that competitor's public pricing page
    And the competitor cell states pricing terms with currency or no-cost status, billing unit, and interval or commitment where applicable

  @ui @regression @edge-case
  Scenario: [54.5] Omit any sample generated repository link from each Verify it block
    Given I open each of the 7 comparison pages in "src/content/compare/"
    Then each "Verify it" section contains only the 4 approved GitHub repository links
    And no "Verify it" section mentions or links to a sample generated repository

  @ui @regression @negative
  Scenario: [54.6] Show no pricing row on the agent comparison
    Given I open "/compare/agent-written-backend"
    Then the "Side by side" table does not contain a "Pricing" row

  @ui @regression @negative
  Scenario: [54.7] Reject a Verify it link that uses http
    When I render "VerifyLink" with href "http://github.com/apsoai/cli"
    Then rendering throws an error that states the link must use https

  @ui @regression @negative
  Scenario: [54.8] Reject non-HTTPS schemes, relative paths, and malformed URLs in VerifyLink
    When I render "VerifyLink" with each href "javascript:alert(1)", "data:text/html,test", "ftp://github.com/apsoai/cli", "//github.com/apsoai/cli", "/cli", "", and "not-a-url"
    Then each render throws an error that states the link must use https
    And rendering "VerifyLink" with href "https://github.com/apsoai/cli" succeeds and outputs an anchor tag
