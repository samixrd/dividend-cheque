import { NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
    rules: [{ pathPattern: "/api/actions/cheque*", apiPath: "/api/actions/cheque*" }],
  });
}
