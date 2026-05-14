import { supabase, supabaseUrl, supabaseAnonKey } from './supabaseClient'

export type IssueResult = {
  success: boolean
  error?: string
  assignmentId?: string
}

export type ReturnResult = {
  success: boolean
  error?: string
}

/**
 * Issue an item to a user
 */
export async function issueItem(itemCode: string, userId: string, dueDate?: Date): Promise<IssueResult> {
  try {
    console.log('[issueItem] Starting issue for code:', itemCode, 'user:', userId)
    console.log('[issueItem] Supabase instance:', 'configured')

    // Step 1: Find the item by code
    console.log('[issueItem] Step 1: Looking up item with code:', itemCode)
    
    // Try direct REST API call instead of query builder
    const restUrl = `${supabaseUrl}/rest/v1/items?code=eq.${encodeURIComponent(itemCode)}&select=id,status,product_id`
    console.log('[issueItem] Calling REST API directly:', restUrl)
    
    let item: any = null
    let itemError: any = null
    
    try {
      const response = await fetch(restUrl, {
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
      })
      console.log('[issueItem] REST API response status:', response.status)
      const data = await response.json()
      console.log('[issueItem] REST API response data:', data)
      
      if (response.ok && data.length > 0) {
        item = data[0]
      } else if (!response.ok) {
        itemError = new Error(`HTTP ${response.status}: ${data.message || 'Unknown error'}`)
      }
    } catch (e: any) {
      console.error('[issueItem] REST API call error:', e)
      itemError = e
    }
    
    console.log('[issueItem] Item lookup result:', { item, error: itemError?.message })

    console.log('[issueItem] Item query result:', { item, itemError: itemError?.message })

    if (itemError) {
      console.error('[issueItem] Item lookup error:', itemError.message)
      return { success: false, error: itemError.message }
    }

    if (!item) {
      console.error('[issueItem] Item not found')
      return { success: false, error: `Item with code "${itemCode}" not found` }
    }

    console.log('[issueItem] Item found:', item)

    if (item.status !== 'in_stock') {
      console.error('[issueItem] Item not in stock:', item.status)
      return { success: false, error: `Item is not available. Current status: ${item.status}` }
    }

    console.log('[issueItem] Step 2: Looking up user with auth_user_id:', userId)
    // Step 2: Find user record
    const userRestUrl = `${supabaseUrl}/rest/v1/users?auth_user_id=eq.${encodeURIComponent(userId)}&select=id`
    console.log('[issueItem] Calling user lookup REST API:', userRestUrl)
    
    let user: any = null
    let userError: any = null
    
    try {
      const response = await fetch(userRestUrl, {
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
      })
      console.log('[issueItem] User lookup response status:', response.status)
      const data = await response.json()
      console.log('[issueItem] User lookup response data:', data)
      
      if (response.ok && data.length > 0) {
        user = data[0]
      } else if (!response.ok) {
        userError = new Error(`HTTP ${response.status}: ${data.message || 'Unknown error'}`)
      }
    } catch (e: any) {
      console.error('[issueItem] User lookup REST API error:', e)
      userError = e
    }
    
    console.log('[issueItem] User lookup result:', { user, error: userError?.message })

    if (userError) {
      console.error('[issueItem] User lookup error:', userError.message)
      return { success: false, error: userError.message }
    }

    if (!user) {
      console.error('[issueItem] User record not found - creating one now')
      // Auto-create user record if it doesn't exist
      try {
        const createUserUrl = `${supabaseUrl}/rest/v1/users?select=id`
        const createResponse = await fetch(createUserUrl, {
          method: 'POST',
          headers: {
            'apikey': supabaseAnonKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            auth_user_id: userId,
          }),
        })
        const createData = await createResponse.json()
        console.log('[issueItem] User creation response:', { status: createResponse.status, data: createData })
        
        if (createResponse.ok && createData.length > 0) {
          user = createData[0]
        } else {
          return { success: false, error: 'Failed to create user record' }
        }
      } catch (e: any) {
        console.error('[issueItem] User creation error:', e)
        return { success: false, error: `Failed to create user record: ${e.message}` }
      }
    }

    console.log('[issueItem] User found/created:', user)

    console.log('[issueItem] Step 3: Creating assignment for item_id:', item.id, 'user_id:', user.id, 'due_at:', dueDate?.toISOString())
    // Step 3: Create assignment via REST API
    const assignmentRestUrl = `${supabaseUrl}/rest/v1/assignments?select=id`
    const assignmentBody = {
      item_id: item.id,
      user_id: user.id,
      status: 'issued',
      due_at: dueDate?.toISOString() || null,
    }
    console.log('[issueItem] Assignment body:', JSON.stringify(assignmentBody))
    console.log('[issueItem] Creating assignment via REST API:', assignmentRestUrl)
    
    let assignment: any = null
    let assignmentError: any = null
    
    try {
      const response = await fetch(assignmentRestUrl, {
        method: 'POST',
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(assignmentBody),
      })
      console.log('[issueItem] Assignment creation response status:', response.status)
      
      const text = await response.text()
      console.log('[issueItem] Assignment creation response text:', text)
      
      let data = null
      if (text) {
        try {
          data = JSON.parse(text)
        } catch (e) {
          console.error('[issueItem] Failed to parse assignment response:', e)
          data = null
        }
      }
      
      console.log('[issueItem] Assignment creation response data:', data)
      
      if (response.ok && data && data.length > 0) {
        assignment = data[0]
      } else if (!response.ok) {
        const errorMsg = data?.message || 'Unknown error'
        assignmentError = new Error(`HTTP ${response.status}: ${errorMsg}`)
      } else if (response.ok) {
        // Success but no data returned - create a dummy assignment object
        assignment = { id: 'created' }
      }
    } catch (e: any) {
      console.error('[issueItem] Assignment creation REST API error:', e)
      assignmentError = e
    }
    
    console.log('[issueItem] Assignment creation result:', { assignment, error: assignmentError?.message })

    if (assignmentError) {
      console.error('[issueItem] Assignment creation error:', assignmentError.message)
      return { success: false, error: `Failed to create assignment: ${assignmentError.message}` }
    }

    if (!assignment) {
      console.error('[issueItem] Assignment not created')
      return { success: false, error: 'Failed to create assignment' }
    }

    console.log('[issueItem] Assignment created:', assignment)

    console.log('[issueItem] Step 4: Updating item status to "issued"')
    // Step 4: Update item status via REST API
    const updateRestUrl = `${supabaseUrl}/rest/v1/items?id=eq.${item.id}`
    console.log('[issueItem] Updating item status via REST API:', updateRestUrl)
    
    let updateError: any = null
    
    try {
      const response = await fetch(updateRestUrl, {
        method: 'PATCH',
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'issued' }),
      })
      console.log('[issueItem] Item update response status:', response.status)
      
      const text = await response.text()
      console.log('[issueItem] Item update response text:', text)
      
      let data = null
      if (text) {
        try {
          data = JSON.parse(text)
        } catch (e) {
          console.error('[issueItem] Failed to parse item update response:', e)
        }
      }
      
      console.log('[issueItem] Item update response data:', data)
      
      if (!response.ok) {
        const errorMsg = data?.message || 'Unknown error'
        updateError = new Error(`HTTP ${response.status}: ${errorMsg}`)
      }
    } catch (e: any) {
      console.error('[issueItem] Item update REST API error:', e)
      updateError = e
    }
    
    console.log('[issueItem] Item update result:', { error: updateError?.message })

    if (updateError) {
      console.error('[issueItem] Item update error:', updateError.message)
      return { success: false, error: `Failed to update item status: ${updateError.message}` }
    }

    console.log('[issueItem] ✓ Success! Item', itemCode, 'issued with assignment ID:', assignment.id)
    return { success: true, assignmentId: assignment.id }
  } catch (err: any) {
    console.error('[issueItem] Unexpected error:', err)
    return { success: false, error: err?.message ?? 'Unknown error occurred' }
  }
}

/**
 * Return an item to stock
 */
export async function returnItem(itemCode: string): Promise<ReturnResult> {
  try {
    console.log('[returnItem] Starting return for code:', itemCode)

    // Step 1: Find the item via REST API
    console.log('[returnItem] Step 1: Looking up item with code:', itemCode)
    const restUrl = `${supabaseUrl}/rest/v1/items?code=eq.${encodeURIComponent(itemCode)}&select=id,status`
    
    let item: any = null
    let itemError: any = null
    
    try {
      const response = await fetch(restUrl, {
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
      })
      
      const text = await response.text()
      let data = null
      if (text) {
        try {
          data = JSON.parse(text)
        } catch (e) {
          console.error('[returnItem] Failed to parse item lookup response:', e)
        }
      }
      
      console.log('[returnItem] Item lookup response:', { status: response.status, data })
      
      if (response.ok && data && data.length > 0) {
        item = data[0]
      } else if (!response.ok) {
        const errorMsg = data?.message || 'Unknown error'
        itemError = new Error(`HTTP ${response.status}: ${errorMsg}`)
      }
    } catch (e: any) {
      console.error('[returnItem] Item lookup error:', e)
      itemError = e
    }

    if (itemError) {
      console.error('[returnItem] Item lookup error:', itemError.message)
      return { success: false, error: itemError.message }
    }

    if (!item) {
      return { success: false, error: `Item with code "${itemCode}" not found` }
    }

    if (item.status !== 'issued') {
      return { success: false, error: `Item is already ${item.status}` }
    }

    console.log('[returnItem] Step 2: Finding assignment for item_id:', item.id)
    // Step 2: Find the active assignment via REST API
    const assignmentRestUrl = `${supabaseUrl}/rest/v1/assignments?item_id=eq.${item.id}&status=eq.issued&select=id&order=issued_at.desc&limit=1`
    
    let assignment: any = null
    let assignmentError: any = null
    
    try {
      const response = await fetch(assignmentRestUrl, {
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
      })
      
      const text = await response.text()
      let data = null
      if (text) {
        try {
          data = JSON.parse(text)
        } catch (e) {
          console.error('[returnItem] Failed to parse assignment lookup response:', e)
        }
      }
      
      console.log('[returnItem] Assignment lookup response:', { status: response.status, data })
      
      if (response.ok && data && data.length > 0) {
        assignment = data[0]
      } else if (!response.ok) {
        const errorMsg = data?.message || 'Unknown error'
        assignmentError = new Error(`HTTP ${response.status}: ${errorMsg}`)
      }
    } catch (e: any) {
      console.error('[returnItem] Assignment lookup error:', e)
      assignmentError = e
    }

    if (assignmentError) {
      console.error('[returnItem] Assignment lookup error:', assignmentError.message)
      return { success: false, error: assignmentError.message }
    }

    console.log('[returnItem] Step 3: Updating assignment status')
    // Step 3: Update assignment status via REST API
    if (assignment) {
      try {
        const response = await fetch(`${supabaseUrl}/rest/v1/assignments?id=eq.${assignment.id}`, {
          method: 'PATCH',
          headers: {
            'apikey': supabaseAnonKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ status: 'returned' }),
        })
        
        const text = await response.text()
        let data = null
        if (text) {
          try {
            data = JSON.parse(text)
          } catch (e) {
            console.error('[returnItem] Failed to parse assignment update response:', e)
          }
        }
        
        console.log('[returnItem] Assignment update response:', { status: response.status, data })
        
        if (!response.ok) {
          const errorMsg = data?.message || 'Unknown error'
          console.error('[returnItem] Assignment update failed:', data)
          return { success: false, error: `Failed to update assignment: ${errorMsg}` }
        }
      } catch (e: any) {
        console.error('[returnItem] Assignment update error:', e)
        return { success: false, error: `Failed to update assignment: ${e.message}` }
      }
    }

    console.log('[returnItem] Step 4: Updating item status to in_stock')
    // Step 4: Update item status via REST API
    try {
      const response = await fetch(`${supabaseUrl}/rest/v1/items?id=eq.${item.id}`, {
        method: 'PATCH',
        headers: {
          'apikey': supabaseAnonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'in_stock' }),
      })
      
      const text = await response.text()
      let data = null
      if (text) {
        try {
          data = JSON.parse(text)
        } catch (e) {
          console.error('[returnItem] Failed to parse item update response:', e)
        }
      }
      
      console.log('[returnItem] Item update response:', { status: response.status, data })
      
      if (!response.ok) {
        const errorMsg = data?.message || 'Unknown error'
        console.error('[returnItem] Item update failed:', data)
        return { success: false, error: `Failed to update item status: ${errorMsg}` }
      }
    } catch (e: any) {
      console.error('[returnItem] Item update error:', e)
      return { success: false, error: `Failed to update item status: ${e.message}` }
    }

    console.log('[returnItem] ✓ Success! Item', itemCode, 'returned to stock')
    return { success: true }
  } catch (err: any) {
    console.error('[returnItem] Unexpected error:', err)
    return { success: false, error: err?.message ?? 'Unknown error occurred' }
  }
}

