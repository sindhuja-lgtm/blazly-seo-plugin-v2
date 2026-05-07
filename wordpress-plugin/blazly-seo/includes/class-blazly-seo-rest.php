<?php
/**
 * Signed REST API for Blazly SEO (server-to-server; no user password stored in Blazly).
 *
 * @package Blazly_SEO
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class Blazly_SEO_REST
 */
class Blazly_SEO_REST {

	const NAMESPACE = 'blazly/v1';

	/**
	 * Singleton.
	 *
	 * @return Blazly_SEO_REST
	 */
	public static function instance() {
		static $inst = null;
		if ( null === $inst ) {
			$inst = new self();
		}
		return $inst;
	}

	/**
	 * Blazly_SEO_REST constructor.
	 */
	private function __construct() {
		add_action( 'rest_api_init', array( $this, 'register_routes' ) );
	}

	/**
	 * Register REST routes.
	 */
	public function register_routes() {
		register_rest_route(
			self::NAMESPACE,
			'/verify',
			array(
				'methods'             => 'POST',
				'permission_callback' => '__return_true',
				'callback'            => array( $this, 'handle_verify' ),
			)
		);

		register_rest_route(
			self::NAMESPACE,
			'/posts',
			array(
				'methods'             => 'POST',
				'permission_callback' => '__return_true',
				'callback'            => array( $this, 'handle_create_post' ),
			)
		);
	}

	/**
	 * Verify HMAC signature ( replay window: 5 minutes ).
	 *
	 * @param WP_REST_Request $request Request.
	 * @return true|WP_Error
	 */
	private function verify_signature( WP_REST_Request $request ) {
		$secret = get_option( 'blazly_connection_secret', '' );
		if ( ! is_string( $secret ) || '' === $secret ) {
			return new WP_Error(
				'blazly_not_configured',
				__( 'Blazly connection secret is not configured. Open Blazly SEO settings in WordPress admin.', 'blazly-seo' ),
				array( 'status' => 500 )
			);
		}

		$ts  = $request->get_header( 'X-Blazly-Timestamp' );
		$sig = $request->get_header( 'X-Blazly-Signature' );
		if ( ! is_string( $ts ) || ! is_string( $sig ) || '' === $ts || '' === $sig ) {
			return new WP_Error(
				'blazly_auth',
				__( 'Missing Blazly signature headers.', 'blazly-seo' ),
				array( 'status' => 401 )
			);
		}

		$ts_int = (int) $ts;
		if ( $ts_int < 1 || abs( time() - $ts_int ) > 300 ) {
			return new WP_Error(
				'blazly_auth',
				__( 'Request timestamp expired or invalid.', 'blazly-seo' ),
				array( 'status' => 401 )
			);
		}

		$body            = $request->get_body();
		$expected        = hash_hmac( 'sha256', $ts . '.' . $body, $secret );
		$sig_normalized  = is_string( $sig ) ? strtolower( trim( $sig ) ) : '';
		$expected_lower  = strtolower( $expected );
		if ( ! hash_equals( $expected_lower, $sig_normalized ) ) {
			return new WP_Error(
				'blazly_auth',
				__( 'Invalid signature.', 'blazly-seo' ),
				array( 'status' => 401 )
			);
		}

		return true;
	}

	/**
	 * POST /blazly/v1/verify
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function handle_verify( WP_REST_Request $request ) {
		$check = $this->verify_signature( $request );
		if ( is_wp_error( $check ) ) {
			return $check;
		}

		return new WP_REST_Response(
			array(
				'success'   => true,
				'site_name' => get_bloginfo( 'name' ),
			),
			200
		);
	}

	/**
	 * POST /blazly/v1/posts
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function handle_create_post( WP_REST_Request $request ) {
		$check = $this->verify_signature( $request );
		if ( is_wp_error( $check ) ) {
			return $check;
		}

		$params = $request->get_json_params();
		if ( ! is_array( $params ) ) {
			return new WP_Error(
				'blazly_invalid_json',
				__( 'Invalid JSON body.', 'blazly-seo' ),
				array( 'status' => 400 )
			);
		}

		$title   = isset( $params['title'] ) ? sanitize_text_field( wp_unslash( $params['title'] ) ) : '';
		$content = isset( $params['content'] ) ? wp_kses_post( wp_unslash( $params['content'] ) ) : '';
		$status  = isset( $params['status'] ) ? sanitize_key( $params['status'] ) : 'draft';

		if ( '' === $title ) {
			return new WP_Error( 'blazly_invalid_post', __( 'Title is required.', 'blazly-seo' ), array( 'status' => 400 ) );
		}

		if ( ! in_array( $status, array( 'draft', 'publish', 'future' ), true ) ) {
			$status = 'draft';
		}

		$author_id = (int) get_option( 'blazly_post_author', 1 );
		if ( $author_id < 1 || ! get_userdata( $author_id ) ) {
			$author_id = 1;
		}

		$postarr = array(
			'post_title'   => $title,
			'post_content' => $content,
			'post_status'  => $status,
			'post_author'  => $author_id,
			'post_type'    => 'post',
		);

		if ( ! empty( $params['excerpt'] ) && is_string( $params['excerpt'] ) ) {
			$postarr['post_excerpt'] = sanitize_textarea_field( wp_unslash( $params['excerpt'] ) );
		}

		if ( ! empty( $params['date'] ) && is_string( $params['date'] ) ) {
			$parsed = strtotime( $params['date'] );
			if ( $parsed ) {
				$postarr['post_date']     = gmdate( 'Y-m-d H:i:s', $parsed );
				$postarr['post_date_gmt'] = gmdate( 'Y-m-d H:i:s', $parsed );
			}
		}

		$post_id = wp_insert_post( wp_slash( $postarr ), true );
		if ( is_wp_error( $post_id ) ) {
			return new WP_Error(
				'blazly_insert_failed',
				$post_id->get_error_message(),
				array( 'status' => 500 )
			);
		}

		$link = get_permalink( $post_id );
		if ( ! is_string( $link ) ) {
			$link = '';
		}

		return new WP_REST_Response(
			array(
				'success' => true,
				'id'      => (int) $post_id,
				'link'    => $link,
			),
			201
		);
	}
}
