<?php
/**
 * Fired when the plugin is uninstalled.
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'blazly_seo_app_url' );
delete_option( 'blazly_seo_launch_mode' );
