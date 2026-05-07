<?php
/**
 * wp-admin menus, settings, and embedded app UI.
 */

defined( 'ABSPATH' ) || exit;

final class Blazly_Seo_Admin {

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
		add_action( 'admin_menu', array( $this, 'register_menus' ) );
	}

	public function register_menus() {
		add_menu_page(
			__( 'Blazly SEO', 'blazly-seo' ),
			__( 'Blazly SEO', 'blazly-seo' ),
			'manage_options',
			'blazly-seo',
			array( $this, 'render_dashboard_page' ),
			'dashicons-chart-line',
			58
		);

		add_submenu_page(
			'blazly-seo',
			__( 'Settings', 'blazly-seo' ),
			__( 'Settings', 'blazly-seo' ),
			'manage_options',
			'blazly-seo-settings',
			array( $this, 'render_settings_page' )
		);
	}

	/**
	 * @param string $url Raw URL.
	 * @return string
	 */
	public function sanitize_app_url( $url ) {
		$url = is_string( $url ) ? trim( $url ) : '';
		if ( '' === $url ) {
			return '';
		}
		if ( ! preg_match( '#^https?://#i', $url ) ) {
			$url = 'https://' . $url;
		}
		return esc_url_raw( $url );
	}

	/**
	 * @param string $mode Launch mode.
	 * @return string
	 */
	public function sanitize_launch_mode( $mode ) {
		$mode = is_string( $mode ) ? $mode : 'new_tab';
		return in_array( $mode, array( 'new_tab', 'iframe' ), true ) ? $mode : 'new_tab';
	}

	/**
	 * Main screen: open or embed Blazly.
	 */
	public function render_dashboard_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$base = get_option( 'blazly_seo_app_url', '' );
		$mode = get_option( 'blazly_seo_launch_mode', 'new_tab' );

		echo '<div class="wrap">';
		echo '<h1>' . esc_html__( 'Blazly SEO', 'blazly-seo' ) . '</h1>';

		if ( '' === $base ) {
			echo '<div class="notice notice-warning"><p>';
			echo esc_html__( 'Add your Blazly app URL under Blazly SEO → Settings (the URL where your Next.js app is hosted).', 'blazly-seo' );
			echo '</p><p><a class="button button-primary" href="' . esc_url( admin_url( 'admin.php?page=blazly-seo-settings' ) ) . '">';
			echo esc_html__( 'Open settings', 'blazly-seo' );
			echo '</a></p></div></div>';
			return;
		}

		$entry = trailingslashit( $base ) . 'login?wp_embed=1';

		echo '<div class="notice notice-info"><p>';
		echo esc_html__( 'Tip: “Open in new tab” is the most reliable option. Google sign-in often blocks popups or embeds inside wp-admin; email/password login usually works in an iframe if your hosted app allows framing (see WORDPRESS_EMBED_ORIGINS).', 'blazly-seo' );
		echo '</p></div>';

		if ( 'iframe' === $mode ) {
			// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- esc_url() applied below.
			$src = esc_url( $entry );
			echo '<iframe title="Blazly SEO" class="blazly-seo-iframe" src="' . $src . '" style="width:100%;min-height:calc(100vh - 200px);border:1px solid #c3c4c7;background:#fff;"></iframe>';
		} else {
			echo '<p><a class="button button-primary button-hero" href="' . esc_url( $entry ) . '" target="_blank" rel="noopener noreferrer">';
			echo esc_html__( 'Open Blazly SEO', 'blazly-seo' );
			echo '</a></p>';
			echo '<p class="description">' . esc_html__( 'Opens in a new browser tab, connected to this site via wp_embed=1.', 'blazly-seo' ) . '</p>';
		}

		echo '</div>';
	}

	public function render_settings_page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}

		if ( isset( $_POST['blazly_seo_settings_submit'] ) ) {
			check_admin_referer( 'blazly_seo_settings_save', 'blazly_seo_nonce' );
			$url = isset( $_POST['blazly_seo_app_url'] ) ? wp_unslash( $_POST['blazly_seo_app_url'] ) : '';
			update_option( 'blazly_seo_app_url', $this->sanitize_app_url( $url ) );

			$mode = isset( $_POST['blazly_seo_launch_mode'] ) ? wp_unslash( $_POST['blazly_seo_launch_mode'] ) : 'new_tab';
			update_option( 'blazly_seo_launch_mode', $this->sanitize_launch_mode( $mode ) );

			echo '<div class="notice notice-success is-dismissible"><p>' . esc_html__( 'Settings saved.', 'blazly-seo' ) . '</p></div>';
		}

		$url  = get_option( 'blazly_seo_app_url', '' );
		$mode = get_option( 'blazly_seo_launch_mode', 'new_tab' );

		echo '<div class="wrap">';
		echo '<h1>' . esc_html__( 'Blazly SEO — Settings', 'blazly-seo' ) . '</h1>';
		echo '<form method="post" action="">';
		wp_nonce_field( 'blazly_seo_settings_save', 'blazly_seo_nonce' );

		echo '<table class="form-table" role="presentation"><tbody>';
		echo '<tr><th scope="row"><label for="blazly_seo_app_url">' . esc_html__( 'Blazly app URL', 'blazly-seo' ) . '</label></th><td>';
		echo '<input name="blazly_seo_app_url" id="blazly_seo_app_url" type="url" class="regular-text code" value="' . esc_attr( $url ) . '" placeholder="https://app.example.com" />';
		echo '<p class="description">' . esc_html__( 'HTTPS URL of your deployed Blazly SEO (Next.js) app, without a trailing path. Example: https://blazly.yourdomain.com', 'blazly-seo' ) . '</p>';
		echo '</td></tr>';

		echo '<tr><th scope="row">' . esc_html__( 'Launch mode', 'blazly-seo' ) . '</th><td>';
		echo '<fieldset>';
		echo '<label><input type="radio" name="blazly_seo_launch_mode" value="new_tab" ' . checked( 'new_tab', $mode, false ) . ' /> ';
		echo esc_html__( 'Open in new tab (recommended)', 'blazly-seo' ) . '</label><br />';
		echo '<label><input type="radio" name="blazly_seo_launch_mode" value="iframe" ' . checked( 'iframe', $mode, false ) . ' /> ';
		echo esc_html__( 'Embed in wp-admin (requires Content-Security-Policy frame-ancestors on the Blazly app)', 'blazly-seo' ) . '</label>';
		echo '</fieldset>';
		echo '<p class="description">' . esc_html__( 'On the Blazly server, set WORDPRESS_EMBED_ORIGINS to your WordPress site origin(s), e.g. https://mysite.com,https://www.mysite.com', 'blazly-seo' ) . '</p>';
		echo '</td></tr>';
		echo '</tbody></table>';

		submit_button( __( 'Save changes', 'blazly-seo' ), 'primary', 'blazly_seo_settings_submit', false );
		echo '</form></div>';
	}
}
