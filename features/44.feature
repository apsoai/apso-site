@issue-44
Feature: Free plan service access rule copy
  As a visitor who compares plans on the pricing page
  I want the Free plan card to state who can deploy a service
  So that the site states the service access rule of 2026-11-16

  @ui @smoke @positive
  Scenario: [44.1] Show the Free plan service access rule on the pricing page
    When I open "/pricing"
    Then the "Free" workspace card description equals "Bring the whole team. Only a service's Owner or Admin can deploy it; its creator starts as Owner. Roles are not managed on Free."
    And the "Free" workspace card feature at index 1 equals "Only a service's Owner or Admin can deploy it; its creator starts as Owner"

  @ui @critical @negative
  Scenario: [44.2] Omit the obsolete deploy claim from src files
    When I search "src" for "can build and deploy" in any letter case
    Then the search returns 0 matches

  @ui @critical @positive
  Scenario: [44.3] Match pricing page FAQ JSON-LD with visible FAQ text
    When I open "/pricing"
    Then the page contains a "FAQPage" JSON-LD object
    And its "mainEntity" count equals the visible FAQ item count
    And the visible FAQ item count is greater than 0
    And each JSON-LD question equals the corresponding visible FAQ question
    And each JSON-LD acceptedAnswer text equals the corresponding visible FAQ answer

  @api @regression @positive
  Scenario: [44.4] Include the updated Free plan description in llms.txt
    When I GET "/llms.txt"
    Then the response status is 200
    And the response body contains "- Free: $0 per workspace. Bring the whole team. Only a service's Owner or Admin can deploy it; its creator starts as Owner. Roles are not managed on Free."
    And the response body does not contain "can build and deploy" in any letter case

  @ui @regression @positive
  Scenario: [44.5] Preserve the other Free plan features on the pricing page
    When I open "/pricing"
    Then the "Free" workspace card has exactly 8 features
    And excluding index 1, its features equal in exact order:
      | Unlimited members |
      | One free hosted service |
      | Database, REST API, and MCP server in every service |
      | AI schema builder, 50K tokens a month |
      | 3 days of logs |
      | Export the code and run it anywhere |
      | Not for commercial use |
