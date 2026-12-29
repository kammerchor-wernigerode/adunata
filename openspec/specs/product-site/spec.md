# product-site Specification

## Purpose
The product site presents Adunata to people outside the project. It lets a person who plans rehearsal weekends judge whether Adunata helps their group, and it tells a technical person what running Adunata needs.

## Requirements

### Requirement: Two pages in German
The product site SHALL consist of a first page at `/` and a second page at `/selbst-betreiben`. Both pages SHALL be written in German and declare German as their language. Each page SHALL have a title and a description of its own.

#### Scenario: A reader opens the first page
- **WHEN** a reader opens `/`
- **THEN** the site serves the first page with German as its declared language, a title and a description

#### Scenario: A reader opens the second page
- **WHEN** a reader opens `/selbst-betreiben`
- **THEN** the site serves the second page with German as its declared language and a title and a description that differ from those of the first page

### Requirement: An unknown address leads back
The site SHALL answer an unknown address with a page of its own in German that says that the page does not exist and links to the first and to the second page. This page SHALL have the head and the foot of the other pages and SHALL not appear in the sitemap.

#### Scenario: A reader follows a wrong address
- **WHEN** a reader opens `/selbst-betreiben/` with a slash at the end or any other unknown address
- **THEN** the site shows its error page with the status 404
- **AND** a link leads to each of the two pages

### Requirement: The pages say that Adunata is in development
Until the first stable release exists, both pages and `llms.txt` SHALL say that Adunata is still in development. The second page and `llms.txt` SHALL also say that no stable release binary exists, that the database schema may change so that an update does not keep existing data and that the container image `nightly` suits test instances and not production. Once a stable release exists, the published site SHALL not show these statements.

#### Scenario: No stable release exists
- **WHEN** a reader opens either page before the first stable release
- **THEN** the page says that Adunata is still in development

#### Scenario: The first stable release
- **WHEN** the first stable release is published
- **THEN** both pages lose the notice without a further step by a person

### Requirement: The first page tells a planner what Adunata does
The first page SHALL say for whom Adunata is made and what it shows to a person who plans. It SHALL show what a person who plans sees in Adunata with pictures of the application. It SHALL say that Adunata runs on a server of the group itself, that this needs a person who knows servers and that Adunata is open source and free.

#### Scenario: A planner reads the first page
- **WHEN** a reader scans the first page from top to bottom
- **THEN** each section pairs a heading and a short text with a picture of the application or with a drawing
- **AND** a section about something that Adunata shows has a picture of the application
- **AND** the last section says that the group runs Adunata on its own server and needs a person who knows servers

### Requirement: The first page leads to the second page
The first page SHALL link to the second page from its head and from its last section. The first page SHALL hold no other call to act.

#### Scenario: A planner passes the site on
- **WHEN** a reader follows the link in the head or the link in the last section of the first page
- **THEN** the second page opens

### Requirement: The second page tells a technical person what running Adunata needs
The second page SHALL list what an instance needs, recommend a reverse proxy with HTTPS, name the ways to install Adunata and name its license. It SHALL link to the installation guide, to the reference of the settings and to the issues of the repository. It SHALL link back to the first page. On the published site, the links to the guides SHALL name the commit of the latest stable release, or the branch `main` while no stable release exists.

#### Scenario: A technical person reads the second page
- **WHEN** a reader opens the second page
- **THEN** it lists a Linux server, PostgreSQL, a web address and a mail server as what an instance needs
- **AND** it recommends a reverse proxy with HTTPS and does not list it as a need
- **AND** it links to the installation guide and to the reference of the settings in the repository

#### Scenario: The guides change after a release
- **WHEN** `main` describes a setting that the latest stable release does not have
- **THEN** the links on the published site lead to the guides of that release

#### Scenario: A new stable release
- **WHEN** a new stable release is published
- **THEN** the links lead to the guides of the new release without a further step by a person

#### Scenario: A technical person wants to know what Adunata is
- **WHEN** a reader follows the link back in the head of the second page
- **THEN** the first page opens

### Requirement: Links to the repository and to the association
The head of both pages SHALL link to the repository of Adunata and to the website of the association that publishes Adunata. Each of these links SHALL be a mark without visible text and SHALL have an accessible name.

#### Scenario: A reader uses a screen reader
- **WHEN** a screen reader reaches the two marks in the head
- **THEN** it announces a name for each that says where the link leads

### Requirement: Imprint and privacy notice
Both pages SHALL end with a foot that holds a link named "Impressum", the German word for imprint, and a link named "Datenschutz", the German word for data protection. The links SHALL lead straight to the imprint and to the privacy notice of the association that publishes the site.

#### Scenario: A reader looks for the publisher
- **WHEN** a reader scrolls to the end of either page
- **THEN** the foot shows the two links
- **AND** each link opens its target with one click

### Requirement: Pictures show invented data
Every picture of the application on the site SHALL show invented people, groups, places and dates only. Every such picture SHALL have an alternative text that says what the picture shows. A picture that only decorates SHALL be hidden from assistive technology.

#### Scenario: A picture of the application
- **WHEN** a picture of the application appears on the site
- **THEN** no name of a real person or a real group is visible in it
- **AND** its alternative text names what the picture shows

#### Scenario: A drawing
- **WHEN** a screen reader passes a drawing that only decorates
- **THEN** it announces nothing for it

### Requirement: Light and dark mode
Both pages SHALL follow the colour scheme of the reader's device. A picture of the application SHALL appear in the variant of that scheme.

#### Scenario: The device asks for the dark scheme
- **WHEN** a reader's device asks for the dark colour scheme
- **THEN** both pages show a dark ground with light text
- **AND** each picture of the application shows the dark variant of the application

### Requirement: Readable on narrow and wide screens
Both pages SHALL be readable at every width from 360 px to 1440 px without scrolling the page sideways.

#### Scenario: A phone
- **WHEN** a reader opens either page at a width of 360 px
- **THEN** the page does not scroll sideways and no text is cut off

### Requirement: No jump while loading
The layout of both pages SHALL stay in place while the typeface and the pictures load.

#### Scenario: The typeface arrives late
- **WHEN** the typeface arrives after the browser has shown the text
- **THEN** no line of the page moves

#### Scenario: A picture arrives late
- **WHEN** a picture of the application arrives after the text
- **THEN** it fills a space that the page already holds for it

### Requirement: Accessible pages
Both pages SHALL have no violation of the rules of axe in light and in dark mode. Every link SHALL show a visible focus when a keyboard reaches it. Text SHALL have a contrast of at least 4.5 to 1 against its ground.

#### Scenario: A reader uses the keyboard
- **WHEN** a reader moves through a page with the tab key
- **THEN** every link is reached and shows a visible focus

#### Scenario: An automatic check
- **WHEN** axe checks either page in light and in dark mode
- **THEN** it reports no violation

### Requirement: Nothing loads from another host
The site SHALL serve its typeface, its pictures and its styles itself. A page SHALL make no request to another host while it loads. The site SHALL set no cookie and run no script that reports the visit to anyone. Each page SHALL carry a Content Security Policy that admits only files of the site and the styles that the build wrote into the page. The site SHALL serve the license text of its typeface and of each other third-party part it ships.

#### Scenario: A page loads
- **WHEN** a browser loads either page
- **THEN** every request goes to the host of the site

#### Scenario: Something foreign gets into a page
- **WHEN** a page holds a script, a style or a picture from another host
- **THEN** the Content Security Policy of the page keeps the browser from loading it

#### Scenario: The licenses of third-party parts
- **WHEN** a reader opens `/licenses.txt`
- **THEN** it holds the license texts of the typeface and of the mark of GitHub

### Requirement: Readable for search engines, agents and browsers
The site SHALL serve a `robots.txt` that allows every crawler and names a sitemap, a sitemap that lists both pages, an `llms.txt` that summarizes Adunata and links to both pages and to the guides in the repository, a `humans.txt` that names the association and a web app manifest with name and icons. Each file SHALL follow its published format.

#### Scenario: A search engine visits the site
- **WHEN** a crawler reads `/robots.txt`
- **THEN** it may read every page and finds the sitemap with the addresses of both pages

#### Scenario: An agent looks for the guides
- **WHEN** an agent reads `/llms.txt`
- **THEN** it finds a summary of Adunata, both pages and the guides for installation and settings

### Requirement: Share data of the two pages
The first and the second page SHALL each declare its canonical address, its keywords and the title, description and picture that a link to it shows when someone shares it.

#### Scenario: Someone shares a link
- **WHEN** a person posts the address of a page in a messenger that shows previews
- **THEN** the page offers a title, a description and a picture of the application with invented names

### Requirement: Published at the address of the association
The site SHALL be reachable over HTTPS at `adunata.kammerchor-wernigerode.de`. The published site SHALL be the state of the branch `main`.

#### Scenario: A change to the site reaches main
- **WHEN** a change to the site is merged into `main`
- **THEN** the published site shows that change without a further step by a person

#### Scenario: A change to the site waits in a pull request
- **WHEN** a change to the site exists only in a pull request
- **THEN** the published site does not show it

### Requirement: A broken site does not reach main
A pull request that changes the site SHALL be checked by a build of the site, by its tests and by a check of its types. The check that the ruleset of `main` requires SHALL fail when one of them fails. A pull request of the software factory that changes the site SHALL wait for the approval of a person.

#### Scenario: A pull request breaks the build of the site
- **WHEN** a pull request changes the site so that its build fails
- **THEN** the required check of the pull request fails

#### Scenario: A pull request changes only the site
- **WHEN** a pull request changes only files of the site
- **THEN** CI builds and tests the site and skips the builds and tests of server and client

#### Scenario: The software factory changes the site
- **WHEN** a pull request of the software factory changes a file of the site
- **THEN** the factory does not merge it before a person approves it
