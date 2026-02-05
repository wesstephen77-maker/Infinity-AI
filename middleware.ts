import { withAuth } from "next-auth/middleware";

export default withAuth(
  function middleware() {
    // no-op; withAuth handles redirects
  },
  {
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: ["/workforce/:path*"],
};
