# Unattended Plug OS install for TEST VMs only. Erases the first disk (sda).
# Test login: ptester / plugos  (throwaway VM account, change it after install)
ostreecontainer --url=ghcr.io/vcarey7/plug-os:latest --transport=containers-storage --no-signature-verification
ignoredisk --only-use=sda
zerombr
clearpart --all --initlabel --disklabel=gpt --drives=sda
autopart --type=btrfs --noswap
lang en_US.UTF-8
keyboard us
timezone America/New_York --utc
network --bootproto=dhcp --activate
rootpw --lock
user --name=ptester --gecos="Plug Tester" --groups=wheel --iscrypted --password=$6$.haqfbcOv5xFKdMT$sEcdl8y.21E2rWogytV9.FU2j3zDlAGbMoT2v03.kFVB8DO0t0ujXqlU5vNN2CoVpRYZyLFysn1NBAYoP6iU6.
firstboot --disable
poweroff
