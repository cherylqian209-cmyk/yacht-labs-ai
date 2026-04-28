export const REVENUE_TRACKER_FALLBACK = {
  title: "Revenue Experiment Tracker",
  description: "A reliable starter template for tracking growth experiments and revenue kinetics.",
  content: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Revenue Experiment Tracker</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Inter:wght@300;400;600&display=swap');
        body { font-family: 'Inter', sans-serif; background: #050505; color: #fff; }
        .mono { font-family: 'JetBrains Mono', monospace; }
        .card { background: #0d0d0d; border: 1px solid #1a1a1a; border-radius: 24px; }
        .accent { color: #0074D9; }
        .bg-accent { background: #0074D9; }
    </style>
</head>
<body class="p-8">
    <div class="max-w-4xl mx-auto">
        <header class="mb-12 flex justify-between items-end">
            <div>
                <h1 class="text-3xl font-mono uppercase tracking-tighter mb-2 italic underline decoration-[#0074D9]">Revenue Experiment Tracker</h1>
                <p class="text-zinc-500 font-light text-sm mono uppercase tracking-widest">Reliability Mode: Active</p>
            </div>
            <div class="text-right">
                <span class="text-xs mono uppercase tracking-widest text-[#0074D9]">Total MRR</span>
                <div class="text-4xl mono font-bold">$12,480</div>
            </div>
        </header>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
            <div class="card p-8">
                <h3 class="text-xs mono uppercase tracking-widest text-zinc-500 mb-6">Active Experiments</h3>
                <div class="space-y-4">
                    <div class="flex justify-between items-center p-3 bg-zinc-900/50 rounded-xl border border-zinc-800">
                        <span class="text-sm font-medium">Pricing Page v2</span>
                        <span class="text-[10px] mono bg-green-500/20 text-green-500 px-2 py-1 rounded">Running</span>
                    </div>
                    <div class="flex justify-between items-center p-3 bg-zinc-900/50 rounded-xl border border-zinc-800">
                        <span class="text-sm font-medium">Checkout Friction Removal</span>
                        <span class="text-[10px] mono bg-yellow-500/20 text-yellow-500 px-2 py-1 rounded">Analyzing</span>
                    </div>
                </div>
            </div>
            <div class="card p-8">
                <h3 class="text-xs mono uppercase tracking-widest text-zinc-500 mb-6">Conversion Kinetics</h3>
                <div class="h-24 flex items-end gap-2">
                    <div class="flex-1 bg-[#0074D9]/20 h-1/2 rounded-t-md"></div>
                    <div class="flex-1 bg-[#0074D9]/40 h-2/3 rounded-t-md"></div>
                    <div class="flex-1 bg-[#0074D9]/60 h-1/3 rounded-t-md"></div>
                    <div class="flex-1 bg-[#0074D9]/80 h-full rounded-t-md animate-pulse"></div>
                </div>
            </div>
        </div>

        <div class="card p-8">
            <div class="flex justify-between items-center mb-8">
                <h2 class="text-xl font-mono uppercase tracking-tight">Recent Sessions</h2>
                <button class="text-xs bg-[#0074D9] text-white px-4 py-2 rounded-full font-bold uppercase tracking-widest hover:scale-105 transition-all">New Entry</button>
            </div>
            <table class="w-full text-left">
                <thead>
                    <tr class="text-[10px] mono uppercase tracking-widest text-zinc-600 border-b border-zinc-800">
                        <th class="pb-4 font-normal">Source</th>
                        <th class="pb-4 font-normal">Intent</th>
                        <th class="pb-4 font-normal text-right">Value</th>
                    </tr>
                </thead>
                <tbody class="text-sm divide-y divide-zinc-900">
                    <tr>
                        <td class="py-4">Twitter / Ref</td>
                        <td class="py-4 text-zinc-400">Builder Onboarding</td>
                        <td class="py-4 text-right mono font-bold">$29.00</td>
                    </tr>
                    <tr>
                        <td class="py-4">Newsletter #42</td>
                        <td class="py-4 text-zinc-400">Pro Upgrade</td>
                        <td class="py-4 text-right mono font-bold">$99.00</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>
</body>
</html>
  `
};
