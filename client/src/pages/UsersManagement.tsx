import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { trpc } from "@/lib/trpc";
import { Search, Filter, Download, Edit2, Trash2, Ban } from "lucide-react";
import { toast } from "sonner";

interface User {
  id: number;
  email: string | null;
  name?: string | null;
  role: "admin" | "user";
  createdAt: Date;
  isVerified?: boolean;
  profileImage?: string | null;
}

export function UsersManagement() {
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "user">("all");
  const [verificationFilter, setVerificationFilter] = useState<"all" | "verified" | "unverified">("all");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [dialogType, setDialogType] = useState<"role" | "suspend" | "delete" | null>(null);
  const [newRole, setNewRole] = useState<"admin" | "user">("user");

  // Fetch all users
  const { data: users = [], isLoading, refetch } = trpc.users.getAllUsers.useQuery({
    limit: 1000,
  });

  // Mutations
  const updateRoleMutation = trpc.users.updateUserRole.useMutation({
    onSuccess: () => {
      toast.success("User role updated successfully");
      refetch();
      setDialogType(null);
      setSelectedUser(null);
    },
    onError: (error) => {
      toast.error(error.message || "Failed to update user role");
    },
  });

  const suspendUserMutation = trpc.users.suspendUser.useMutation({
    onSuccess: () => {
      toast.success("User account suspended");
      refetch();
      setDialogType(null);
      setSelectedUser(null);
    },
    onError: (error) => {
      toast.error(error.message || "Failed to suspend user");
    },
  });

  const deleteUserMutation = trpc.users.deleteUser.useMutation({
    onSuccess: () => {
      toast.success("User account deleted");
      refetch();
      setDialogType(null);
      setSelectedUser(null);
    },
    onError: (error) => {
      toast.error(error.message || "Failed to delete user");
    },
  });

  // Filter and search users
  const filteredUsers = useMemo(() => {
    return users.filter((user: User) => {
      // Search filter
      const matchesSearch =
        (user.email?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
        (user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);

      // Role filter
      const matchesRole = roleFilter === "all" || user.role === roleFilter;

      // Verification filter
      const matchesVerification =
        verificationFilter === "all" ||
        (verificationFilter === "verified" && user.isVerified) ||
        (verificationFilter === "unverified" && !user.isVerified);

      return matchesSearch && matchesRole && matchesVerification;
    });
  }, [users, searchQuery, roleFilter, verificationFilter]);

  const handleExportCSV = () => {
    const headers = ["ID", "Email", "Username", "Role", "Verified", "Created At"];
    const rows = filteredUsers.map((user: User) => [
      user.id,
      user.email || "N/A",
      user.name || "N/A",
      user.role,
      user.isVerified ? "Yes" : "No",
      new Date(user.createdAt).toLocaleDateString(),
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row: any[]) => row.join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleChangeRole = (user: User) => {
    setSelectedUser(user);
    setNewRole(user.role === "admin" ? "user" : "admin");
    setDialogType("role");
  };

  const handleSuspendUser = (user: User) => {
    setSelectedUser(user);
    setDialogType("suspend");
  };

  const handleDeleteUser = (user: User) => {
    setSelectedUser(user);
    setDialogType("delete");
  };

  const confirmAction = () => {
    if (!selectedUser) return;

    switch (dialogType) {
      case "role":
        updateRoleMutation.mutate({
          userId: selectedUser.id,
          newRole: newRole,
        });
        break;
      case "suspend":
        suspendUserMutation.mutate({
          userId: selectedUser.id,
        });
        break;
      case "delete":
        deleteUserMutation.mutate({
          userId: selectedUser.id,
        });
        break;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f0f0f] via-[#0f0f0f] to-[#0f0f0f] p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">Users Management</h1>
          <p className="text-[#f1f1f1]">Search, filter, and manage all users in TRILLIONER LINK</p>
        </div>

        {/* Search and Filters */}
        <Card className="mb-6 p-6 bg-[#272727] border-[#3f3f3f]">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search Bar */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-[#f1f1f1] mb-2">
                <Search className="inline w-4 h-4 mr-2" />
                Search Users
              </label>
              <Input
                placeholder="Search by email or username..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-[#272727] border-[#3f3f3f] text-white placeholder:text-[#aaaaaa]"
              />
            </div>

            {/* Role Filter */}
            <div>
              <label className="block text-sm font-medium text-[#f1f1f1] mb-2">
                <Filter className="inline w-4 h-4 mr-2" />
                Role
              </label>
              <Select value={roleFilter} onValueChange={(value: any) => setRoleFilter(value)}>
                <SelectTrigger className="bg-[#272727] border-[#3f3f3f] text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#272727] border-[#3f3f3f]">
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="user">User</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Verification Filter */}
            <div>
              <label className="block text-sm font-medium text-[#f1f1f1] mb-2">
                Verification Status
              </label>
              <Select
                value={verificationFilter}
                onValueChange={(value: any) => setVerificationFilter(value)}
              >
                <SelectTrigger className="bg-[#272727] border-[#3f3f3f] text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[#272727] border-[#3f3f3f]">
                  <SelectItem value="all">All Users</SelectItem>
                  <SelectItem value="verified">Verified</SelectItem>
                  <SelectItem value="unverified">Unverified</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Export Button */}
          <div className="mt-4 flex justify-end">
            <Button
              onClick={handleExportCSV}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
            >
              <Download className="w-4 h-4 mr-2" />
              Export as CSV
            </Button>
          </div>
        </Card>

        {/* Results Summary */}
        <Card className="mb-6 p-4 bg-[#272727] border-[#3f3f3f]">
          <p className="text-[#f1f1f1]">
            Showing <span className="font-bold text-white">{filteredUsers.length}</span> of{" "}
            <span className="font-bold text-white">{users.length}</span> users
          </p>
        </Card>

        {/* Users Table */}
        <Card className="bg-[#272727] border-[#3f3f3f] overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-[#f1f1f1]">Loading users...</div>
          ) : filteredUsers.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-[#272727]/50">
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableHead className="text-[#f1f1f1]">ID</TableHead>
                    <TableHead className="text-[#f1f1f1]">Email</TableHead>
                    <TableHead className="text-[#f1f1f1]">Username</TableHead>
                    <TableHead className="text-[#f1f1f1]">Role</TableHead>
                    <TableHead className="text-[#f1f1f1]">Verified</TableHead>
                    <TableHead className="text-[#f1f1f1]">Joined</TableHead>
                    <TableHead className="text-[#f1f1f1]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user: User) => (
                    <TableRow
                      key={user.id}
                      className="border-white/10 hover:bg-[#272727]/50 transition-colors"
                    >
                      <TableCell className="text-[#f1f1f1]">{user.id}</TableCell>
                      <TableCell className="text-[#f1f1f1]">{user.email || "N/A"}</TableCell>
                      <TableCell className="text-[#f1f1f1]">
                        {user.name || "N/A"}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            user.role === "admin"
                              ? "bg-red-500/20 text-red-300"
                              : "bg-blue-500/20 text-blue-300"
                          }`}
                        >
                          {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            user.isVerified
                              ? "bg-green-500/20 text-green-300"
                              : "bg-yellow-500/20 text-yellow-300"
                          }`}
                        >
                          {user.isVerified ? "✓ Yes" : "✗ No"}
                        </span>
                      </TableCell>
                      <TableCell className="text-[#f1f1f1]">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-blue-600/20 border-blue-500 hover:bg-blue-600/40 text-blue-300"
                            onClick={() => handleChangeRole(user)}
                          >
                            <Edit2 className="w-3 h-3 mr-1" />
                            Role
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-yellow-600/20 border-yellow-500 hover:bg-yellow-600/40 text-yellow-300"
                            onClick={() => handleSuspendUser(user)}
                          >
                            <Ban className="w-3 h-3 mr-1" />
                            Suspend
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-red-600/20 border-red-500 hover:bg-red-600/40 text-red-300"
                            onClick={() => handleDeleteUser(user)}
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="p-8 text-center text-[#f1f1f1]">
              No users found matching your filters
            </div>
          )}
        </Card>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8">
          <Card className="p-6 bg-[#272727] border-[#3f3f3f]">
            <div className="text-center">
              <p className="text-[#f1f1f1] text-sm mb-2">Total Users</p>
              <p className="text-4xl font-bold text-white">{users.length}</p>
            </div>
          </Card>
          <Card className="p-6 bg-[#272727] border-[#3f3f3f]">
            <div className="text-center">
              <p className="text-[#f1f1f1] text-sm mb-2">Admins</p>
              <p className="text-4xl font-bold text-red-400">
                {users.filter((u: User) => u.role === "admin").length}
              </p>
            </div>
          </Card>
          <Card className="p-6 bg-[#272727] border-[#3f3f3f]">
            <div className="text-center">
              <p className="text-[#f1f1f1] text-sm mb-2">Verified Users</p>
              <p className="text-4xl font-bold text-green-400">
                {users.filter((u: User) => u.isVerified).length}
              </p>
            </div>
          </Card>
        </div>
      </div>

      {/* Alert Dialogs */}
      <AlertDialog open={dialogType !== null} onOpenChange={() => setDialogType(null)}>
        <AlertDialogContent className="bg-[#272727] border-[#3f3f3f]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">
              {dialogType === "role" && "Change User Role"}
              {dialogType === "suspend" && "Suspend User Account"}
              {dialogType === "delete" && "Delete User Account"}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[#f1f1f1]">
              {dialogType === "role" && (
                <div className="space-y-4">
                  <p>
                    Are you sure you want to change {selectedUser?.name || selectedUser?.email}'s role from{" "}
                    <span className="font-bold">{selectedUser?.role}</span> to{" "}
                    <span className="font-bold">{newRole}</span>?
                  </p>
                  <Select value={newRole} onValueChange={(value: any) => setNewRole(value)}>
                    <SelectTrigger className="bg-[#272727] border-[#3f3f3f] text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#272727] border-[#3f3f3f]">
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="user">User</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              {dialogType === "suspend" && (
                <p>
                  This will suspend the account for {selectedUser?.name || selectedUser?.email}. They will not be
                  able to log in until the suspension is lifted.
                </p>
              )}
              {dialogType === "delete" && (
                <p className="text-red-300">
                  This action is permanent and cannot be undone. All data associated with{" "}
                  {selectedUser?.name || selectedUser?.email} will be deleted.
                </p>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex gap-3 justify-end">
            <AlertDialogCancel className="bg-[#272727] border-[#3f3f3f] text-white hover:bg-[#3f3f3f]">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmAction}
              disabled={updateRoleMutation.isPending || suspendUserMutation.isPending || deleteUserMutation.isPending}
              className={`${
                dialogType === "delete"
                  ? "bg-red-600 hover:bg-red-700"
                  : dialogType === "suspend"
                    ? "bg-yellow-600 hover:bg-yellow-700"
                    : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              {updateRoleMutation.isPending || suspendUserMutation.isPending || deleteUserMutation.isPending
                ? "Processing..."
                : dialogType === "role"
                  ? "Change Role"
                  : dialogType === "suspend"
                    ? "Suspend"
                    : "Delete"}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
