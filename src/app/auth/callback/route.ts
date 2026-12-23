import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The "reset your password" email link lands here.
export async function GET(request: NextRequest) {
  // "code" is Supabase's standard link, which must be opened in the browser that
  // asked for it. "token_hash" is the optional email template from the README,
  // which also works on another device.
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if (code || tokenHash) {
    const supabase = await createClient();
    const { error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash! });
    if (!error) {
      const response = NextResponse.redirect(new URL("/reset-password", request.url));
      response.cookies.set("hv_recovery", "1", {
        httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", maxAge: 900, path: "/",
      });
      return response;
    }
  }
  return NextResponse.redirect(new URL("/forgot-password?expired=1", request.url));
}
