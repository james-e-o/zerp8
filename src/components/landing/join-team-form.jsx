"use client";

const recipient = "onwuasoanyajames@gmail.com";

export default function JoinTeamForm() {
  function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = formData.get("name");
    const email = formData.get("email");
    const message = formData.get("message");
    const subject = encodeURIComponent("Joining the wipify team");
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`);

    window.location.href = `mailto:${recipient}?subject=${subject}&body=${body}`;
  }

  return (
    <form onSubmit={handleSubmit} className="grid w-full max-w-[420px] gap-2.5">
      <label className="grid gap-1 text-[10px] font-medium text-[#555968]">
        Your name
        <input required name="name" autoComplete="name" className="h-9 rounded border border-[#e3e2e8] bg-[#fbfbfd] px-2.5 text-[11px] text-[#17192a] outline-none focus:border-[#5148e5]" />
      </label>
      <label className="grid gap-1 text-[10px] font-medium text-[#555968]">
        Email
        <input required type="email" name="email" autoComplete="email" className="h-9 rounded border border-[#e3e2e8] bg-[#fbfbfd] px-2.5 text-[11px] text-[#17192a] outline-none focus:border-[#5148e5]" />
      </label>
      <label className="grid gap-1 text-[10px] font-medium text-[#555968]">
        A short message
        <textarea required name="message" rows={3} className="resize-y rounded border border-[#e3e2e8] bg-[#fbfbfd] px-2.5 py-2 text-[11px] text-[#17192a] outline-none focus:border-[#5148e5]" />
      </label>
      <button type="submit" className="mt-1 inline-flex min-h-10 items-center justify-center gap-2 self-start rounded bg-[#5148e5] px-4 text-[11px] font-semibold text-white transition-colors hover:bg-[#4038cc]">
        Send a note
      </button>
      <p className="m-0 text-[9px] leading-4 text-[#8a8d98]">This opens your email app so you can review and send your message.</p>
    </form>
  );
}
