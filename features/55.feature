@issue-55
Feature: Blog post navigation and author attribution
  As a blog reader
  I want to navigate to the previous and next blog posts and see the existing byline
  So that I can read posts in order and know who wrote each post

  @ui @smoke @positive
  Scenario: [55.1] Show a previous link and a next link on a middle post
    Given the blog posts "introducing-apso", "apso-vs-supabase", and "why-we-built-byoa" exist
    When I open "/blog/apso-vs-supabase"
    Then I see a "Previous" link to "/blog/introducing-apso" with text "Introducing Apso: Agent-Driven Backend Generation"
    And I see a "Next" link to "/blog/why-we-built-byoa" with text "Why We Built BYOA (Bring Your Own Auth)"

  @ui @regression @edge-case
  Scenario: [55.2] Show only a next link on the oldest post
    Given the blog posts "introducing-apso", "apso-vs-supabase", and "why-we-built-byoa" exist
    When I open "/blog/introducing-apso"
    Then I see a "Next" link to "/blog/apso-vs-supabase" with text "Apso vs Supabase: A Different Philosophy on Backend Development"
    And I do not see a "Previous" link

  @ui @regression @edge-case
  Scenario: [55.3] Show only a previous link on the newest post
    Given the blog posts "introducing-apso", "apso-vs-supabase", and "why-we-built-byoa" exist
    When I open "/blog/why-we-built-byoa"
    Then I see a "Previous" link to "/blog/apso-vs-supabase" with text "Apso vs Supabase: A Different Philosophy on Backend Development"
    And I do not see a "Next" link

  @ui @critical @positive
  Scenario: [55.4] Preserve the existing byline on all three posts
    When a reader opens each published post
    Then the byline reads "Apso Team" with initial "A"

  Scenario: [55.5] Preserve the author name in article metadata
    When a reader opens each published post
    Then the Article JSON-LD author name is "Apso Team"

  Scenario: [55.6] Identify the team as an organization
    When a reader opens each published post
    Then the Article JSON-LD author type is "Organization"
