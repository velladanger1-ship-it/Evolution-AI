import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No auth header' }), { status: 401 })
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    )

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid user' }), { status: 401 })
    }

    const { prompt, existingFiles = [], model = 'claude-3-sonnet-20241022' } = await req.json()

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': Deno.env.get('ANTHROPIC_API_KEY') ?? '',
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        system: `You are an expert full-stack web developer. Generate complete, production-ready HTML/CSS/JS code.
        Always return a JSON object with this exact shape: { files: [{ path: string, content: string }], explanation: string }.
        Files must always include index.html. Use modern practices: semantic HTML5, CSS custom properties,
        mobile-first responsive design, vanilla JS unless a framework is requested. No placeholder content - make it real and complete.`,
        messages: [{
          role: 'user',
          content: `Current files: ${JSON.stringify(existingFiles.map((f: { path: string }) => f.path))}\n\nRequest: ${prompt}`
        }]
      })
    })

    const data = await response.json()
    const content = data.content[0].text
    const jsonMatch = content.match(/\{[\s\S]*\}/)
    const result = jsonMatch ? JSON.parse(jsonMatch[0]) : { files: [], explanation: 'Failed to parse response' }

    // Track usage
    await supabaseClient.from('api_usage').insert({
      user_id: user.id,
      model,
      tokens_used: (data.usage?.input_tokens ?? 0) + (data.usage?.output_tokens ?? 0),
      prompt_tokens: data.usage?.input_tokens,
      completion_tokens: data.usage?.output_tokens
    })

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500
    })
  }
})
