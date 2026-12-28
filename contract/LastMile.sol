// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// Local model. There is no token or payment functionality. All amounts are simulated cents.
contract LastMile {
    address constant BUYER = address(0x1001);
    address constant CARRIER = address(0x1002);
    address constant INSPECTOR = address(0x1003);
    address constant ARBITRATOR = address(0x1004);
    enum Stage { Empty, Funded, Sailing, Arrived, Cancelled }
    enum Status { Sealed, Held, Disputed, Accepted, Refunded, Replacement, Voided }
    struct Lot {
        uint units;
        uint price;
        uint damaged;
        int peak;
        uint carrier;
        uint buyer;
        Status status;
        bytes32 report;
    }
    Stage public stage;
    Lot[] public lots;
    uint public deposit;
    uint public paid;
    uint public returned;
    uint public hour;
    uint public deadline;
    bytes32 public manifest;
    mapping(bytes32 => bool) private scans;

    // lot = 0 denotes an order-wide entry. Deltas are in cents.
    event Entry(string action, uint lot, address actor, uint atHour, uint toCarrier, uint toBuyer,
        uint remaining, bytes32 document, int peak, uint affected);
    modifier only(address role) { require(msg.sender == role, "Wrong role"); _; }
    function record(string memory action, uint id, uint c, uint b, bytes32 doc) private {
        paid += c;
        returned += b;
        emit Entry(action, id, msg.sender, hour, c, b, deposit - paid - returned, doc,
            id == 0 ? int(0) : lots[id-1].peak, id == 0 ? 0 : lots[id-1].damaged);
    }
    function fund(uint[] calldata units, uint[] calldata prices, bytes32 doc) external only(BUYER) {
        require(stage == Stage.Empty, "Already funded");
        require(units.length == prices.length && units.length > 0 && units.length <= 8, "Invalid manifest");
        for(uint i; i < units.length; i++) {
            require(units[i] > 0 && prices[i] > 0, "Empty lot");
            lots.push(Lot(units[i], prices[i], 0, 0, 0, 0, Status.Sealed, 0));
            deposit += units[i] * prices[i];
        }
        stage = Stage.Funded;
        manifest = doc;
        record("Funded",0,0,0,doc);
    }
    function cancel() external only(BUYER) {
        require(stage == Stage.Funded, "Cancel before departure");
        for(uint i; i < lots.length; i++) {
            Lot storage l = lots[i];
            l.status = Status.Voided;
            l.buyer = l.units * l.price;
        }
        stage = Stage.Cancelled;
        record("Cancelled",0,0,deposit,manifest);
    }
    function depart() external only(CARRIER) {
        require(stage == Stage.Funded, "Already departed or unpaid");
        stage = Stage.Sailing;
        hour = 1;
        uint advance;
        for(uint i; i < lots.length; i++) {
            Lot storage l = lots[i];
            l.carrier = l.units * l.price / 5;
            advance += l.carrier;
        }
        record("Departed",0,advance,0,manifest);
    }
    function arrive(uint time) external only(CARRIER) {
        require(stage == Stage.Sailing && time >= 24 && time <= 96, "Invalid arrival");
        stage = Stage.Arrived;
        deadline = time + 12;
        hour = time;
        record(time > 36 ? "Delayed arrival" : "Arrived",0,0,0,manifest);
    }
    function item(uint id) private view returns (Lot storage) {
        require(stage == Stage.Arrived && id > 0 && id <= lots.length, "Check arrival and lot");
        return lots[id-1];
    }
    function finish(Lot storage l, uint id, Status status, uint refund, string memory action) private {
        uint release = l.units * l.price - l.carrier - refund;
        l.status = status;
        l.buyer = refund;
        l.carrier += release;
        record(action,id,release,refund,l.report);
    }
    // peak in tenths of a degree Celsius. Crate exposure is a modeled inspector input.
    function inspect(uint id, int peak, uint exposed, bytes32 doc) external only(INSPECTOR) {
        Lot storage l = item(id);
        require(l.status == Status.Sealed, "Duplicate scan");
        require(exposed > 0 && exposed <= l.units, "Invalid exposure");
        l.peak = peak;
        l.report = doc;
        if(peak > 40) {
            l.status = Status.Held;
            l.damaged = exposed;
            record("Exception",id,0,0,doc);
        } else finish(l,id,Status.Accepted,0,"Cleared");
    }
    function dispute(uint id) external only(BUYER) {
        Lot storage l = item(id);
        require(hour <= deadline, "Window closed");
        require(l.status == Status.Held, "No open exception");
        l.status = Status.Disputed;
        record("Disputed",id,0,0,l.report);
    }
    function evidence(uint id, bytes32 doc) external {
        require(msg.sender == INSPECTOR || msg.sender == BUYER || msg.sender == CARRIER, "Wrong role");
        Lot storage l = item(id);
        require(l.status == Status.Held || l.status == Status.Disputed, "Lot is not on hold");
        require(!scans[doc], "Duplicate reference");
        scans[doc] = true;
        if(hour <= deadline) l.report = keccak256(abi.encode(l.report, doc));
        record(hour <= deadline ? "Evidence" : "Late evidence",id,0,0,doc);
    }
    function expire() external only(CARRIER) {
        require(stage == Stage.Arrived && hour <= deadline, "Window not open");
        for(uint i; i < lots.length; i++) require(lots[i].status != Status.Sealed, "Finish inspections first");
        hour = deadline + 1;
        record("Window closed",0,0,0,manifest);
    }
    function accept(uint id) external {
        require(msg.sender == BUYER || (msg.sender == CARRIER && hour > deadline), "Buyer or expired window required");
        Lot storage l = item(id);
        require(l.status == Status.Held, "No open exception");
        finish(l,id,Status.Accepted,0,"Accepted");
    }
    function resolve(uint id, bool replace) external only(ARBITRATOR) {
        Lot storage l = item(id);
        require(l.status == Status.Disputed, "Dispute required");
        if(replace) finish(l,id,Status.Replacement,0,"Replacement");
        else finish(l,id,Status.Refunded,(l.units*l.price - l.carrier)*l.damaged/l.units,"Partial refund");
    }
    function totals() external view returns (Stage, uint, uint, uint, uint, uint, uint, uint) {
        return (stage,deposit,paid,returned,deposit-paid-returned,hour,deadline,lots.length);
    }
}
