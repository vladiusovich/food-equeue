<script lang="ts">
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import { getAppContext } from "$lib/stores/index.svelte";
    import UI from "$lib/components/ui";

    const app = getAppContext();

    const qrDots = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1];

    // Reopened app with a live session: go straight to the order
    $effect(() => {
        if (app.user.isLoggedIn) {
            goto(resolve("/order"), { replaceState: true });
        }
    });
</script>

{#if app.user.session === "none"}
    <div class="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-10 text-center">
        <div class="flex items-center gap-2">
            <div class="size-7 rounded-[9px] bg-primary-500"></div>
            <span class="text-base font-bold text-surface-50">eQueue</span>
        </div>

        <div class="rounded-[18px] border border-surface-700/40 bg-surface-800 p-6">
            <div class="grid grid-cols-5 gap-1.5 size-30">
                {#each qrDots as dot, i (i)}
                    <div class={["rounded-[3px]", dot ? "bg-primary-500" : "bg-surface-50/8"]}></div>
                {/each}
            </div>
        </div>

        <div class="flex flex-col gap-2">
            <h2 class="text-xl font-bold text-surface-50">Scan your ticket QR code</h2>
            <p class="text-sm font-medium text-surface-200">Your status will appear here right after scanning</p>
        </div>
    </div>
{:else}
    <div class="flex flex-1 items-center justify-center py-10">
        <UI.Spinner size={56} thickness={6} arc={270} duration="0.9s" />
    </div>
{/if}
