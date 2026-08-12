import { Store as StoreIcon, Check, ChevronsUpDown } from 'lucide-react';
import { useStore, Store } from '../contexts/StoreContext';
import { useAuth } from '../contexts/AuthContext';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

export function StoreSwitcher() {
  const { user } = useAuth();
  const { activeStore, availableStores, setActiveStore, isLoading } = useStore();

  if (isLoading || !activeStore) {
    return (
      <Button variant="outline" className="w-[200px] justify-between text-muted-foreground" disabled>
        <div className="flex items-center gap-2">
          <StoreIcon className="size-4" />
          <span>Loading store...</span>
        </div>
      </Button>
    );
  }

  // Non-admins just see their assigned store name as a static label if they only have one
  if (user?.role !== 'admin' && availableStores.length <= 1) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 text-sm font-medium border rounded-md bg-muted/50 text-foreground dark:border-slate-700">
        <StoreIcon className="size-4 text-primary" />
        <span className="truncate max-w-[150px]">{activeStore.name}</span>
      </div>
    );
  }

  // Admins or users with multiple stores get the dropdown switcher
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="w-[220px] justify-between border-border dark:border-slate-700 hover:bg-accent">
          <div className="flex items-center gap-2 truncate">
            <StoreIcon className="size-4 text-primary" />
            <span className="truncate">{activeStore.name}</span>
          </div>
          <ChevronsUpDown className="size-4 opacity-50 shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[220px] dark:bg-slate-800 dark:border-slate-700 p-1">
        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Available Stores
        </div>
        {availableStores.map((store: Store) => (
          <DropdownMenuItem
            key={store._id}
            onClick={() => setActiveStore(store)}
            className="flex items-center justify-between cursor-pointer py-2 rounded-sm dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <div className="flex items-center gap-2 truncate">
              <StoreIcon className="size-4 opacity-70" />
              <span className="truncate">{store.name}</span>
            </div>
            {activeStore._id === store._id && (
              <Check className="size-4 text-primary shrink-0" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
