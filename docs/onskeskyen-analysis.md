# Ønskeskyen (GoWish) – Competitor Analysis

Analysed 2026-12-02 from public pages on onskeskyen.dk: landing page, About, Terms of Use, Privacy Policy, sitemap.

**Limitations:** the public site is a thin marketing page. The actual app (web and mobile) requires login, and I did not use it. Features below come from the site copy and legal documents, so UI details, ranking logic and any features not mentioned in them are unverified.

## Overview
- Danish wishlist and "social shopping" platform, founded 2015, operated by GoWish ApS (also gowish.com).
- Claims 20M+ registered users and 800M+ wishes added.
- Available on desktop web and as iOS/Android apps. Apps are promoted as the main experience.
- Free for users. Revenue comes from affiliate links, direct brand agreements and advertising.

## Features offered

### Core
- Create wishes and multiple wishlists in a few clicks.
- Save wishes from many brands/shops (product name, description, image, price). Users may also paste any third-party URL.
- Create, edit, archive, delete and rearrange wishes and lists.
- Share lists via link, SMS, email and QR code.
- **Reserve wishes**: friends and family reserve items to avoid duplicate gifts. Reserving requires a user profile.
- List visibility: public, friends only, unlisted link, private.
- Profile with picture, cover image and list covers.

### Social
- Search users by name (name, username, picture shown). Profile can be hidden from search.
- "Invite your friends" via phone contacts sync (opt-in permission).
- Friends concept ("friends only" lists).

### Discovery and shopping
- Inspiration universe: trending lists, event lists, top lists of popular products per occasion.
- Gift Generator (suggests gifts, age-limited for kids).
- Search across brands and a "Brands" partner page.
- "Product match": finds the same product across partner shops.
- Similar-product recommendations based on what is on your list.

### Accounts
- Account required to create lists **and** to reserve wishes. Email signup, 15+ (date of birth required), one profile per person.
- Kids Account: sub-profile controlled by a parent. Children can manage lists and share lists via link, SMS, email and QR code. They get no social features and see no ads.
- Newsletter and push notifications (marketing, birthday offers, partner products). Newsletter signup asks for name and postal code.

## Monetisation and data practices (the pain points)
- Users must accept that marketing is shown on the platform. Partner brands can display products in trending lists, event lists and other placements.
- Affiliate links and commissions on purchases made through partner links.
- Recommendations and inspiration lists "may contain advertisements and affiliate links".
- Demographic segmentation (age, gender, country) and wishlist-based audience groups used for advertising.
- Targeted advertising and data sharing with data collaboration partners via hashed email, behind two separate consents. This is not applied to under-18s.
- Collected data: name, email, date of birth, gender, postal code, country, optional phone and picture, wishes, reservations, contacts (opt-in).
- Terms reserve the right to change or delete features, lists and profiles at any time.
- Not verified: whether paying partners are ranked by bid or payment. The terms only confirm partner placements, not the ranking logic.

## Gaps and opportunities for our app
| Their approach | Our opposite |
|---|---|
| Account needed to create lists **and** to reserve | Account only for the list creator; visitors reserve without signing up |
| Reservations tied to a named profile | Anonymous reservation option |
| Ads, affiliate links, promoted brand placements | No ads and no paid placement. Neutral, creator-controlled links |
| Heavy data collection (DOB, gender, postal code, contacts, ad profiling) | Minimal data (email for the creator only, no ad tracking) |
| Pushes app installs and newsletters | Fast web-first (PWA) experience |
| Share by link, SMS, email, QR code | Match all of these (link and QR code at minimum) |

## Candidate MVP scope (match the essentials, skip the commercial layer)
1. Creator signs up and creates a wishlist (title, occasion, date, cover).
2. Add wishes (name, link, image, price, note), with auto-fill from a pasted URL.
3. Shareable link and QR code with unlisted/private/public visibility.
4. Visitors open the list with no login and reserve an item, with an optional name or anonymous. The creator does not see who reserved by default (keeps the surprise).
5. Mark items as purchased and prevent double reservation.

## Later ideas
- AI gift suggestions and link-to-wish extraction (Gemini).
- Multiple lists per user, group/shared lists, collaborative gifts (split a gift).
- Reminders for occasions, Danish-language UI, PWA install.

## Sources
- https://onskeskyen.dk/da (landing page)
- https://onskeskyen.dk/da/about
- https://onskeskyen.dk/da/terms-of-use
- https://onskeskyen.dk/da/privacy-policy
- https://onskeskyen.dk/sitemap.txt
