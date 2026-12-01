<script setup lang="ts">
// "Request access" on the login page: emails the admins, who invite the person if approved.
import { ref } from 'vue'
import { Loader2, AlertCircle, CheckCircle } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

const open = ref(false)
const form = ref({ name: '', email: '', note: '', website: '' })
const sending = ref(false)
const error = ref('')
const sent = ref('')

const reset = (isOpen: boolean) => {
  if (!isOpen) return
  form.value = { name: '', email: '', note: '', website: '' }
  error.value = ''
  sent.value = ''
}

const submit = async () => {
  error.value = ''
  sending.value = true
  try {
    const result = await $fetch('/api/request-access', { method: 'POST', body: form.value })
    sent.value = result.message
  } catch (e: any) {
    error.value = e?.data?.statusMessage || e?.statusMessage || 'Your request could not be sent. Please try again later.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open" @update:open="reset">
    <DialogTrigger as-child>
      <Button variant="link" class="p-0 h-auto">Request access</Button>
    </DialogTrigger>
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Request access</DialogTitle>
        <DialogDescription>
          GibClaim is for Gibraltar staff. Send your details to the admins, and they'll email you an invite once they've confirmed who you are.
        </DialogDescription>
      </DialogHeader>

      <Alert v-if="sent" variant="default">
        <CheckCircle class="h-4 w-4" />
        <AlertTitle>Request sent</AlertTitle>
        <AlertDescription>{{ sent }}</AlertDescription>
      </Alert>

      <form v-else id="request-access-form" class="space-y-4" @submit.prevent="submit">
        <Alert v-if="error" variant="destructive">
          <AlertCircle class="h-4 w-4" />
          <AlertTitle>Not sent</AlertTitle>
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>
        <div class="space-y-2">
          <Label for="request-name">Full name</Label>
          <Input id="request-name" v-model="form.name" autocomplete="name" maxlength="100" required />
        </div>
        <div class="space-y-2">
          <Label for="request-email">Email</Label>
          <Input id="request-email" v-model="form.email" type="email" autocomplete="email" placeholder="your@email.com" required />
        </div>
        <div class="space-y-2">
          <Label for="request-note">Message (optional)</Label>
          <Textarea id="request-note" v-model="form.note" maxlength="1000" rows="3" placeholder="Your department, or who your manager is" />
        </div>
        <!-- Hidden from people; bots that fill it in are ignored -->
        <input v-model="form.website" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="absolute -left-[9999px] h-0 w-0 opacity-0" />
      </form>

      <DialogFooter>
        <Button v-if="sent" @click="open = false">Close</Button>
        <template v-else>
          <Button variant="outline" @click="open = false">Cancel</Button>
          <Button type="submit" form="request-access-form" :disabled="sending">
            <Loader2 v-if="sending" class="mr-2 h-4 w-4 animate-spin" />
            Send request
          </Button>
        </template>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
