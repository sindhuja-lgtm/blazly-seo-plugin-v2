
import { redirect } from 'next/navigation';

/**
 * The root page for the application.
 *
 * This component handles the root URL ('/'). It uses a server-side redirect
 * to immediately forward users to the '/dashboard' route, which is the main
 * entry point of the application after login.
 *
 * While `middleware.ts` also performs this redirect, having this page ensures
 * that the application's routing is correctly handled during the build process
 * and provides a robust fallback, resolving potential 404 errors.
 */
export default function RootPage() {
  redirect('/dashboard');
}
