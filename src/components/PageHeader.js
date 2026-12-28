import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export default function PageHeader({ title, description, action, navigation }) {
  return (
    <div className="border-line">
      <div className="flex items-center justify-between gap-4 pb-3">
        <div>
          {description && (
            <Tooltip delayDuration={7000}>
              <TooltipTrigger asChild>
                <h1
                  tabIndex={0}
                  className="w-fit cursor-help rounded-sm text-lg font-semibold tracking-tight text-core focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-core"
                >
                  {title}
                </h1>
              </TooltipTrigger>
              <TooltipContent
                side="bottom"
                align="start"
                sideOffset={4}
                showArrow={false}
                className="max-w-xl whitespace-normal border border-border bg-popover text-popover-foreground shadow-md"
              >
                {description}
              </TooltipContent>
            </Tooltip>
          )}
          {!description && (
            <h1 className="text-lg font-semibold tracking-tight text-core">{title}</h1>
          )}
        </div>
        {action && <div className="shrink-0 ">{action}</div>}
      </div>
      {navigation}
    </div>
  );
}