@issue-44
Feature: Free plan card states the service access rule
  As a visitor comparing workspace plans on the pricing page
  I want the Free plan card to state who can deploy a service
  So that the marketing site matches the service access rule of 2026-11-16 and the app pricing catalog

  @ui @smoke @positive
  Scenario: [44.1] Free plan card displays the service access rule
    Given a user opens "/pricing"
    When the user reads the Free workspace plan card
    Then the card description equals "Bring the whole team. Only a service's Owner or Admin can deploy it; its creator starts as Owner. Roles are not managed on Free."
    And the card feature list includes "Only a service's Owner or Admin can deploy it; its creator starts as Owner"
    And the card feature list includes "Unlimited members"
    And the card feature list includes "One free hosted service"
    And the card feature list includes "Not for commercial use"

  @ui @critical @positive
  Scenario: [44.2] Free plan export matches the server pricing catalog features
    Given a test loads "workspacePlans" from "src/components/marketing/pricing-plans.tsx"
    When the test reads the entry with name "Free"
    Then its features list includes "Unlimited members"
    And its features list includes "Only a service's Owner or Admin can deploy it; its creator starts as Owner"
    And its features list includes "One free hosted service"
    And its features list includes "Not for commercial use"
    And its features list keeps "Database, REST API, and MCP server in every service"
    And its features list keeps "AI schema builder, 50K tokens a month"
    And its features list keeps "3 days of logs"
    And its features list keeps "Export the code and run it anywhere"
    And its description contains "Only a service's Owner or Admin can deploy it; its creator starts as Owner"

  @ui @critical @negative
  Scenario: [44.3] Source files contain no "can build and deploy" match
    When a check runs `rg -i 'can build and deploy' src` from the repository root
    Then the command exits with status 1
    And the command output is empty

  @ui @critical @negative
  Scenario: [44.4] Pricing page omits the old Free plan deploy copy
    Given a user opens "/pricing"
    When the user inspects the rendered page text
    Then the page text does not contain "Everyone in the workspace can build and deploy" in any letter case
    And the page text does not contain "Everyone can build and deploy" in any letter case

  @ui @critical @positive
  Scenario: [44.5] Pricing page FAQ JSON-LD matches the visible FAQ
    Given a user opens "/pricing"
    When a check parses the `script[type="application/ld+json"]` element with `"@type": "FAQPage"`
    Then `mainEntity` contains 7 question entries
    And the number of visible `<dt>` and `<dd>` FAQ pairs equals the length of `mainEntity`
    And for each pair, `mainEntity[i].name` equals the `<dt>` text and `mainEntity[i].acceptedAnswer.text` equals the `<dd>` text

  @api @regression @edge-case
  Scenario: [44.6] llms.txt publishes the updated Free plan description
    When a client requests GET "/llms.txt"
    Then the response status is 200
    And the response body contains "- Free: $0 per workspace. Bring the whole team. Only a service's Owner or Admin can deploy it; its creator starts as Owner. Roles are not managed on Free."
    And the response body does not contain "can build and deploy" in any letter case

  @ui @regression @edge-case
  Scenario: [44.7] Free plan card fits desktop and mobile viewports without clipping
    Given a user opens "/pricing" at viewport width 1280 and viewport width 375
    When a check measures the Free workspace plan card and captures screenshots of both viewports
    Then the Free workspace plan card `scrollWidth` is less than or equal to its `clientWidth`
    And the document `scrollWidth` is less than or equal to the viewport width
    And the screenshots show the full text "Only a service's Owner or Admin can deploy it; its creator starts as Owner" without overlap or clipping
    And the checkmark icon for each wrapped bullet aligns with the first line of the bullet text
