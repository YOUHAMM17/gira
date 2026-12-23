import '@fontsource-variable/inter';
import { createApp } from 'vue';
import App from './App.vue';
import { routeur } from './routes.ts';
import './style.css';
createApp(App).use(routeur).mount('#app');
