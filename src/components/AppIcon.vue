<script setup lang="ts">
// The application's icon, drawn inline so it follows the page's size. It is
// decoration: the title beside it names the page.
</script>

<template>
  <svg
    class="app-icon"
    viewBox="0 0 512 512"
    aria-hidden="true"
    focusable="false"
  >
    <rect width="512" height="512" rx="112" fill="#16212b" />
    <rect x="40" y="40" width="432" height="68" rx="34" fill="#0e161d" />
    <circle cx="90" cy="74" r="11" fill="#7f95a6" />
    <circle cx="126" cy="74" r="11" fill="#7f95a6" />
    <circle cx="162" cy="74" r="11" fill="#60a5fa" />
    <g transform="translate(256 292) scale(.7) translate(-256 -256)">
      <path
        d="M156 90V430M256 60V380M356 120V340"
        stroke="#7f95a6"
        stroke-width="12"
        stroke-linecap="round"
      />
      <rect x="120" y="250" width="72" height="130" rx="16" fill="#7f95a6" />
      <rect x="220" y="140" width="72" height="200" rx="16" fill="#e8eef2" />
      <rect x="320" y="170" width="72" height="150" rx="16" fill="#60a5fa" />
      <path d="M96 400L190 300L270 330L416 130" fill="none" stroke="#60a5fa" />
    </g>
  </svg>
</template>

<style scoped>
.app-icon {
  block-size: 2.5rem;
  flex: none;
  inline-size: 2.5rem;
}
</style>
