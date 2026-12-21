import { createRouter, createWebHashHistory } from 'vue-router'
import Landing from '../views/Landing.vue'
import Transactions from '../views/Transactions.vue'
import Statistics from '../views/Statistics.vue'

const routes = [
  { path: '/', name: 'landing', component: Landing },
  { path: '/transactions', name: 'transactions', component: Transactions },
  { path: '/statistics', name: 'statistics', component: Statistics },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

export default createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior() { return { top: 0 } },
})
