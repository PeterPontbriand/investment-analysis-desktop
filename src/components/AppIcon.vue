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
    <rect x="84" y="160" width="150" height="40" rx="20" fill="#7f95a6" />
    <rect x="84" y="240" width="190" height="40" rx="20" fill="#7f95a6" />
    <rect x="84" y="320" width="130" height="40" rx="20" fill="#7f95a6" />
    <rect x="84" y="400" width="160" height="40" rx="20" fill="#7f95a6" />
    <circle
      cx="316"
      cy="272"
      r="84"
      fill="#16212b"
      fill-opacity=".85"
      stroke="#60a5fa"
      stroke-width="26"
    />
    <path
      d="M376 332l62 62"
      stroke="#60a5fa"
      stroke-width="30"
      stroke-linecap="round"
    />
    <path
      d="M282 290l22-24 22 14 24-34"
      fill="none"
      stroke="#e8eef2"
      stroke-width="14"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

<style scoped>
.app-icon {
  block-size: 2.5rem;
  flex: none;
  inline-size: 2.5rem;
}
</style>
