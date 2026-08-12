import { Button } from "./button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface DataTablePaginationProps {
  page: number;
  setPage: (page: number) => void;
  limit: number;
  setLimit: (limit: number) => void;
  total: number;
}

export function DataTablePagination({
  page,
  setPage,
  limit,
  setLimit,
  total,
}: DataTablePaginationProps) {
  const totalPages = Math.ceil(total / limit) || 1;
  const startRecord = (page - 1) * limit + 1;
  const endRecord = Math.min(page * limit, total);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between px-2 py-4 gap-4 bg-white dark:bg-gray-900 border-t border-slate-100 dark:border-slate-800">
      <div className="flex-1 text-sm text-slate-500 dark:text-slate-400">
        {total > 0 ? (
          <>
            Showing <span className="font-medium text-slate-900 dark:text-slate-100">{startRecord}</span> to{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">{endRecord}</span> of{" "}
            <span className="font-medium text-slate-900 dark:text-slate-100">{total}</span> records
          </>
        ) : (
          "No records found"
        )}
      </div>
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 lg:gap-8">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Rows per page</p>
          <Select
            value={`${limit}`}
            onValueChange={(value) => {
              setLimit(Number(value));
              setPage(1); // Reset to page 1 on limit change
            }}
          >
            <SelectTrigger className="h-8 w-[70px] bg-white dark:bg-gray-900 text-sm">
              <SelectValue placeholder={limit} />
            </SelectTrigger>
            <SelectContent side="top">
              {[10, 25, 50, 100].map((pageSize) => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-300">
          Page {page} of {totalPages}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="h-8 w-8 p-0 lg:flex"
            onClick={() => setPage(page - 1)}
            disabled={page <= 1}
          >
            <span className="sr-only">Go to previous page</span>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="h-8 w-8 p-0 lg:flex"
            onClick={() => setPage(page + 1)}
            disabled={page >= totalPages}
          >
            <span className="sr-only">Go to next page</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

