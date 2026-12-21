<script lang="ts">
    import { page } from "$app/state";
    import { resolve } from "$app/paths";
    import { ReceiptText } from "@lucide/svelte";
    import { getAppContext } from "$lib/stores/index.svelte";

    const app = getAppContext();

    // Set by the API's receipt link (GET /api/r/:token) or by the app on a 401
    const messages: Record<string, { title: string; text: string }> = {
        not_found: {
            title: "Receipt not found",
            text: "This QR code doesn't match any order. Make sure you scan the code printed on your receipt.",
        },
        expired: {
            title: "This order is closed",
            text: "The receipt link is no longer active. Thank you for your visit!",
        },
    };

    const fallback = { title: "Something went wrong", text: "Please scan the QR code on your receipt again." };

    let message = $derived(messages[page.url.searchParams.get("reason") ?? ""] ?? fallback);
</script>

<div class="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-10 text-center">
    <div class="rounded-[18px] border border-surface-700/40 bg-surface-800 p-6">
        <ReceiptText class="size-10 text-surface-200" />
    </div>

    <div class="flex flex-col gap-2">
        <h2 class="text-xl font-bold text-surface-50">{message.title}</h2>
        <p class="text-sm font-medium text-surface-200">{message.text}</p>
    </div>

    {#if app.user.isLoggedIn}
        <a
            href={resolve("/order")}
            class="rounded-full border border-surface-700/40 bg-surface-800 px-6 py-2 text-xs font-bold text-surface-200 active:opacity-80"
        >
            Back to my order
        </a>
    {/if}
</div>
