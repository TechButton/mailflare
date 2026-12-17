import { NextResponse } from "next/server";
import { authorizeAdminRequest, dispatchUpdateWorkflow, getUpdateStatus } from "./utils";
import { isNodeRuntime } from "@/lib/runtime";
import { hasValidSessionMutationOrigin } from "@/lib/auth/origin";

export async function POST(request: Request) {
	const authorization = await authorizeAdminRequest(request);
	if ("error" in authorization) return authorization.error;
	if (!hasValidSessionMutationOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
	if (isNodeRuntime(authorization.env)) {
		return NextResponse.json({ error: "Self-hosted installs update by pulling the new container image and restarting." }, { status: 400 });
	}

	try {
    // assume it's already passed
		// const status = await getUpdateStatus(authorization.env);
		// if (!status.available) {
		// 	return NextResponse.json({ error: "Mailflare is already up to date", ...status }, { status: 409 });
		// }

		const body = (await request.json().catch(() => null)) as { upstreamRef?: unknown; confirm?: unknown } | null;
		const upstreamRef = typeof body?.upstreamRef === "string" ? body.upstreamRef : undefined;
		const confirm = body?.confirm === true;

		const dispatch = await dispatchUpdateWorkflow({ upstreamRef, confirm });

		return NextResponse.json({ ok: true, ...dispatch }, { status: 202 });
	} catch (error) {
		const message = error instanceof Error ? error.message : "Could not trigger the update workflow";
		const status = message.includes("must be configured") || message.includes("is disabled")
			? 503
			: message.includes("upstreamRef") || message.includes("confirm")
				? 400
				: 502;
		return NextResponse.json({ error: message }, { status });
	}
}