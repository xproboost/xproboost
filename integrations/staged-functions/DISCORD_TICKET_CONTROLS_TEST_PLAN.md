# Discord Support Ticket Controls — Staged Test Plan

## Scope
This staged change adds staff-only priority marking and staff-only reopening for existing Discord support ticket channels. It does not create a new database table and does not modify production handlers, webhooks, secrets, order state, wallet balances, payments, withdrawals, escrow, disputes, or KYC.

## Storage and compatibility
- Ticket ownership and lifecycle continue to use the existing Discord channel topic convention.
- Existing topics remain valid: `xproboost-ticket:<owner_id>` and `xproboost-ticket-closed:<owner_id>:<timestamp>`.
- Priority is an additive suffix on open tickets only: `xproboost-ticket:<owner_id>:0:priority`.
- Ticket lookup recognizes both the original topic and the priority suffix, preventing duplicate open tickets when priority is enabled.
- Closing a priority ticket uses the existing closed topic format and clears the priority marker; reopening returns it to the normal open topic.
- Existing close controls and owner/support authorization remain in place.

## Manual acceptance checks
1. Create a new ticket as a normal member. Confirm the member can view and write, while @everyone cannot view.
2. Click the priority control as the ticket owner. Confirm it is denied and the channel topic is unchanged.
3. Click the priority control as a member of Xpro Support or Xpro Staff. Confirm the priority marker appears and the admin overview count increments.
4. Toggle priority off as support. Confirm the marker disappears and the count decrements.
5. Open the ticket again from the bot. Confirm the existing ticket is reused rather than creating a duplicate.
6. Close the ticket using the existing confirmation flow. Confirm the owner cannot send new messages and the transcript remains available to support.
7. Click reopen as the owner. Confirm it is denied and permissions are unchanged.
8. Reopen as support. Confirm the owner can send messages again, the ticket topic returns to the open format, and the existing transcript remains.
9. Verify legacy tickets using the original topic format can still be closed and reopened.
10. Verify Arabic and English help/menu routes and all existing slash commands/buttons continue to work.

## Release gate
- Run the repository Deno edge-function checks and CodeQL.
- Perform the manual Discord checks in a test channel before promoting the staged handler.
- Do not deploy this staged handler automatically.