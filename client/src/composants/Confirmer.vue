<script setup lang="ts">
import Fenetre from './Fenetre.vue';
defineProps<{ titre: string; bouton: string; danger?: boolean }>(); const emit = defineEmits<{ oui: []; fermer: [] }>();
</script>
<template><Fenetre :titre="titre" :large="460" @fermer="emit('fermer')"><form @submit.prevent="emit('oui')"><div style="margin-bottom:18px"><slot /></div><div class="fin"><button type="button" class="b n" @click="emit('fermer')">Annuler</button><button class="b" :class="danger ? 'd' : 'p'" autofocus>{{ bouton }}</button></div></form></Fenetre></template>
