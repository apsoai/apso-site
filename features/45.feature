@issue-45
Feature: Upgrade Next.js to fix SecurityFatalError in npm run build
  As a site maintainer
  I want to upgrade next and eslint-config-next past the vulnerable 16.4.x releases
  So that npm run build and the Cloudflare Worker build pass without SecurityFatalError

  @e2e @smoke @positive
  Scenario: [45.1] Build and lint the site with the upgraded next package
    Given package.json pins dependencies.next to "16.4.6"
    And npm ci installs the dependencies from package-lock.json
    When I run npm run lint and npm run build
    Then npm run lint exits with code 0
    And npm run build exits with code 0
    And the npm run build output does not contain "SecurityFatalError"
    And .next/prerender-manifest.json contains prerendered entries for "/", "/pricing", "/privacy-policy", "/templates", "/who-its-for", "/use-cases", "/use-cases/saas-backend", "/use-cases/saas-backend/opengraph-image", "/use-cases/saas-backend/twitter-image", "/llms.txt", "/sitemap.xml", "/opengraph-image", and "/twitter-image"

  @e2e @critical @negative
  Scenario: [45.2] Reject a package.json that pins vulnerable next 16.4.3
    Given a version check that rejects any next version at or below "16.4.4"
    When the check evaluates a package.json fixture with dependencies.next set to "16.4.3"
    Then the check rejects the fixture and names "16.4.3" as vulnerable
    And the check rejects a fixture with dependencies.next set to "16.4.4"
    And the check accepts the repository package.json manifest

  @e2e @critical @security
  Scenario: [45.3] Confirm the resolved next version clears the security vulnerability
    Given package-lock.json and node_modules/next/package.json exist after npm ci
    When the security check reads the resolved next version and the @next/* package versions
    Then the resolved next version in package-lock.json and node_modules/next/package.json is "16.4.6"
    And every resolved @next/* package in package-lock.json matches version "16.4.6"
    And the npm bulk advisory endpoint returns HTTP 200 with a JSON object equal to {} or {"next":[]} for next "16.4.6"
    And the advisory validator rejects a non-empty advisory object, an unexpected object such as {"error":"unavailable"}, an array, null, and invalid JSON
    And the security check refuses a resolved next fixture at or below "16.4.4"

  @e2e @regression @edge-case
  Scenario: [45.4] Match eslint-config-next to next within @opennextjs/cloudflare peerDependencies
    Given package.json pins next and eslint-config-next as exact semver strings
    And package-lock.json locks @opennextjs/cloudflare at "1.20.13", @opennextjs/aws at "4.1.12", and wrangler at "4.152.0"
    When the compatibility check evaluates package.json and package-lock.json
    Then devDependencies["eslint-config-next"] equals dependencies.next ("16.4.6")
    And devDependencies["@opennextjs/cloudflare"] is "^1.20.13" and devDependencies.wrangler is "^4.152.0"
    And package-lock.json resolves @opennextjs/cloudflare to "1.20.13", @opennextjs/aws to "4.1.12", and wrangler to "4.152.0"
    And the resolved next version satisfies @opennextjs/cloudflare peerDependencies.next ">=15.5.28 <16 || >=16.4.1"
    And the check rejects a fixture where eslint-config-next differs from next
    And the check rejects a fixture where next is "16.4.0"

  @e2e @smoke @positive
  Scenario: [45.5] Build the Cloudflare Worker bundle with opennextjs-cloudflare
    Given package.json pins next to "16.4.6" and keeps @opennextjs/cloudflare at "^1.20.13"
    When I run npm run cf:build
    Then npm run cf:build exits with code 0
    And .open-next/worker.js exists
