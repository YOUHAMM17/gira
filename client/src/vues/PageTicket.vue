<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import TicketDetail from '../composants/TicketDetail.vue';
const route = useRoute(), r = useRouter();
</script>
<template><div class="pt"><TicketDetail :id="String(route.params.id)" @fermer="r.push(`/projet/${String(route.params.id).split('-')[0]}/tableau`)" @aller="r.push(`/ticket/${$event}`)" /></div></template>
<style scoped>.pt{margin:-12px -20px 0}@media(max-width:760px){.pt{margin:-12px -14px 0}}</style>
