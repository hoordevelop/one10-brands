import { AdminFrame } from "@/components/admin-shell";
import { HaiderAdminForm } from "@/components/haider-admin";
import { recentConversations } from "@/lib/haider/conversation";
import { getHaiderSettings, openaiConfigured } from "@/lib/haider/settings";
import { speechStatus } from "@/lib/haider/speech";

export const metadata = { title: "HAIDER" };

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(date)} UTC`;
}

export default async function HaiderAdminPage() {
  const [settings, conversations] = await Promise.all([getHaiderSettings(), recentConversations()]);
  const speech = speechStatus();
  return (
    <AdminFrame
      title="HAIDER"
      lede="Turn the assistant on, edit what it says first, and read recent chats. The API key stays in the server environment and is not shown here."
    >
      <HaiderAdminForm settings={settings} configured={openaiConfigured()} speechReason={speech.reason} />
      <section className="mt-12">
        <h2 className="font-display text-3xl text-white">Recent chats</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-mist">
          The newest 15 conversations. Messages are the visitor’s words and HAIDER’s replies. Environment secrets are not included.
        </p>
        {conversations.length === 0 ? (
          <p className="mt-6 rounded-xl border border-white/10 bg-panel px-5 py-8 text-sm text-mist">No chats yet.</p>
        ) : (
          <div className="mt-6 space-y-3">
            {conversations.map((conversation) => (
              <details key={conversation.id} className="rounded-xl border border-white/10 bg-panel px-4 py-3">
                <summary className="cursor-pointer text-sm text-white">
                  {when(conversation.updatedAt)} · {conversation.messages.length === 1 ? "1 message" : `${conversation.messages.length} messages`}
                </summary>
                <div className="mt-4 space-y-3">
                  {conversation.messages.length === 0 ? <p className="text-sm text-mist">Empty conversation.</p> : null}
                  {conversation.messages.map((message) => (
                    <p key={message.id} className="text-sm leading-6">
                      <span className="text-mist">{message.role === "user" ? "Visitor" : "HAIDER"} · {when(message.createdAt)}</span>
                      <span className="mt-1 block whitespace-pre-wrap">{message.content}</span>
                    </p>
                  ))}
                </div>
              </details>
            ))}
          </div>
        )}
      </section>
    </AdminFrame>
  );
}
