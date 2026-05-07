<?php
/**
 * Plugin Name:       Blazly SEO
 * Plugin URI:        https://blazly.com
 * Description:       Connects your WordPress admin to the Blazly SEO cloud app (AI blog writing, SEO tools). Keeps AI keys and billing on the hosted app; this plugin only adds a secure admin entry point.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Blazly
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       blazly-seo
 */

defined( 'ABSPATH' ) || exit;

define( 'BLAZLY_SEO_VERSION', '1.0.0' );
define( 'BLAZLY_SEO_PLUGIN_FILE', __FILE__ );
define( 'BLAZLY_SEO_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );

require_once BLAZLY_SEO_PLUGIN_DIR . 'includes/class-blazly-seo-plugin.php';

/**
 * @return Blazly_Seo_Plugin
 */
function blazly_seo() {
	return Blazly_Seo_Plugin::instance();
}

blazly_seo();
