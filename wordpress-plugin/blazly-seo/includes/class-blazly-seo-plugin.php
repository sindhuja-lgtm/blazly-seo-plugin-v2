<?php
/**
 * Core plugin loader.
 */

defined( 'ABSPATH' ) || exit;

require_once BLAZLY_SEO_PLUGIN_DIR . 'includes/class-blazly-seo-admin.php';

final class Blazly_Seo_Plugin {

	private static $instance = null;

	/**
	 * @return self
	 */
	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	private function __construct() {
		if ( is_admin() ) {
			Blazly_Seo_Admin::instance();
		}

		add_action( 'rest_api_init', array( $this, 'register_rest_routes' ) );
	}

	public function register_rest_routes() {
		register_rest_route(
			'blazly-seo/v1',
			'/status',
			array(
				'methods'             => 'GET',
				'callback'            => array( $this, 'rest_status' ),
				'permission_callback' => array( $this, 'rest_permission_manage_options' ),
			)
		);
	}

	public function rest_permission_manage_options() {
		return current_user_can( 'manage_options' );
	}

	/**
	 * Simple authenticated ping for future deep integration (e.g. publish from Blazly).
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public function rest_status( $request ) {
		return new WP_REST_Response(
			array(
				'ok'             => true,
				'plugin_version' => BLAZLY_SEO_VERSION,
				'site_url'       => get_site_url(),
				'wp_version'     => get_bloginfo( 'version' ),
			),
			200
		);
	}
}
