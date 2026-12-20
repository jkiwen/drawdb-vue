<script setup lang="ts">
import { RouterLink, RouterView } from "vue-router";
import { t } from "@drawdb/vue-sdk";
import { useAppAppearance } from "./composables/use-app-appearance.ts";

const { resolvedTheme } = useAppAppearance();
</script>

<template>
  <div class="app" :class="`theme-${resolvedTheme}`" :data-theme="resolvedTheme">
    <header class="app-header">
      <RouterLink class="brand" to="/" data-testid="brand">drawDB</RouterLink>
      <nav class="app-nav">
        <RouterLink to="/" data-testid="nav-home">{{ t("diagrams") }}</RouterLink>
        <RouterLink to="/templates" data-testid="nav-templates">{{ t("templates") }}</RouterLink>
      </nav>
    </header>
    <main class="app-main">
      <RouterView />
    </main>
  </div>
</template>
