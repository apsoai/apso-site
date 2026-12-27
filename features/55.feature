@issue-55
Feature: Blog post navigation and author attribution
  As a blog reader
  I want to navigate to the previous and next blog posts and see the real author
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
  Scenario: [55.4] Show the author "Matt Cullerton" on each blog post
    When I open "/blog/introducing-apso"
    Then the page displays the author name "Matt Cullerton"
    And the page displays the author initial "M"
    When I open "/blog/apso-vs-supabase"
    Then the page displays the author name "Matt Cullerton"
    And the page displays the author initial "M"
    When I open "/blog/why-we-built-byoa"
    Then the page displays the author name "Matt Cullerton"
    And the page displays the author initial "M"

  @ui @critical @positive
  Scenario: [55.5] Put "Matt Cullerton" in the articleSchema JSON-LD author name
    When I open "/blog/introducing-apso"
    Then the "application/ld+json" script with "@type" equal to "Article" sets "author.name" to "Matt Cullerton"
    When I open "/blog/apso-vs-supabase"
    Then the "application/ld+json" script with "@type" equal to "Article" sets "author.name" to "Matt Cullerton"
    When I open "/blog/why-we-built-byoa"
    Then the "application/ld+json" script with "@type" equal to "Article" sets "author.name" to "Matt Cullerton"

  @ui @regression @negative
  Scenario: [55.6] Show no "Apso Team" author text on a blog post
    When I open "/blog/introducing-apso"
    Then the page does not contain "Apso Team"
    When I open "/blog/apso-vs-supabase"
    Then the page does not contain "Apso Team"
    When I open "/blog/why-we-built-byoa"
    Then the page does not contain "Apso Team"

  @ui @critical @positive
  Scenario: [55.7] Set articleSchema JSON-LD author type to "Person" on each blog post
    When I open "/blog/introducing-apso"
    Then the "application/ld+json" script with "@type" equal to "Article" sets "author.@type" to "Person"
    When I open "/blog/apso-vs-supabase"
    Then the "application/ld+json" script with "@type" equal to "Article" sets "author.@type" to "Person"
    When I open "/blog/why-we-built-byoa"
    Then the "application/ld+json" script with "@type" equal to "Article" sets "author.@type" to "Person"
