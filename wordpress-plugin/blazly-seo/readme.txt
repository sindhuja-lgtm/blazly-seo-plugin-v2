=== Blazly SEO ===
Contributors: blazly
Tags: seo, ai, content, blog, blazly
Requires at least: 6.0
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Connect WordPress to the Blazly SEO cloud application (AI writing and SEO tools) from wp-admin.

== Description ==

Blazly SEO is hosted separately (Next.js). This plugin does not run AI inside WordPress; it provides a secure, capability-checked entry point for administrators.

* Adds a **Blazly SEO** menu in wp-admin.
* Opens your hosted app with `wp_embed=1` so the app can adjust behavior inside WordPress.
* Optional **iframe** embed requires you to allow your WordPress origin via `WORDPRESS_EMBED_ORIGINS` on the Blazly server.

REST: `GET /wp-json/blazly-seo/v1/status` (requires user with `manage_options` and a valid cookie session or application password when called remotely).

== Installation ==

1. Copy the `blazly-seo` folder to `wp-content/plugins/blazly-seo`.
2. Activate **Blazly SEO** under Plugins.
3. Go to **Blazly SEO → Settings** and enter your deployed Blazly app URL (HTTPS).
4. Choose **Open in new tab** (recommended) or **Embed in wp-admin**.
5. If embedding, on the Blazly host set environment variable `WORDPRESS_EMBED_ORIGINS` to your site origins (comma-separated), redeploy, then test.

== Frequently Asked Questions ==

= Where are API keys stored? =

Firebase, Gemini, Stripe, and other secrets stay on your **hosted Blazly app**, not in WordPress.

= Why does Google login fail in the iframe? =

Google often blocks OAuth in embedded contexts. Use **Open in new tab** or sign in with email and password in the iframe.

== Changelog ==

= 1.0.0 =
* Initial release: admin menu, settings, optional iframe, REST status endpoint.
